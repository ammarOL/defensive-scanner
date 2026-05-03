"use client";

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

type Target = {
  id: number;
  hostname: string;
  rootDomain: string;
};

type AllowlistedRoot = {
  id: number | null;
  rootDomain: string;
  source: "built-in" | "user";
  createdAt: string | null;
};

type Finding = {
  id: number;
  category: string;
  severity: string;
  title: string;
  source: string;
};

type Job = {
  id: number;
  type: "port" | "subdomain" | "sqli" | "xss" | "zap_baseline";
  status: "queued" | "running" | "completed" | "failed";
  target: Target;
  findings: Finding[];
};

type SelectableScanType = "port" | "subdomain" | "sqli" | "xss";

type Report = {
  id: number;
  title: string;
  createdAt: string;
  jobIds: number[];
};

type RefreshOptions = {
  includeTargets?: boolean;
  silent?: boolean;
};

const POLL_INTERVAL_MS = 2500;

export function DashboardClient({
  username,
  initialTargets,
  initialJobs,
  initialReports,
  initialAllowlistedRoots,
}: {
  username: string;
  initialTargets: Target[];
  initialJobs: Job[];
  initialReports: Report[];
  initialAllowlistedRoots: AllowlistedRoot[];
}) {
  const [targets, setTargets] = useState(initialTargets);
  const [jobs, setJobs] = useState(initialJobs);
  const [reports, setReports] = useState(initialReports);
  const [allowlistedRoots, setAllowlistedRoots] = useState(initialAllowlistedRoots);
  const [targetInput, setTargetInput] = useState("juice-shop.herokuapp.com");
  const [allowlistInput, setAllowlistInput] = useState("");
  const [selectedTargetId, setSelectedTargetId] = useState<number | null>(initialTargets[0]?.id ?? null);
  const [scanType, setScanType] = useState<SelectableScanType>("port");
  const [message, setMessage] = useState<string>("");
  const [reportStatusMessage, setReportStatusMessage] = useState<string>("");
  const [reportJobIds, setReportJobIds] = useState<string>("");
  const [zapJson, setZapJson] = useState<string>("");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isEnqueueing, setIsEnqueueing] = useState(false);
  const [isAddingTarget, setIsAddingTarget] = useState(false);
  const [isAddingAllowlistRoot, setIsAddingAllowlistRoot] = useState(false);
  const [isCreatingReport, setIsCreatingReport] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const refreshInFlightRef = useRef(false);
  const reportStatusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasActiveJobs = useMemo(
    () => jobs.some((job) => job.status === "queued" || job.status === "running"),
    [jobs],
  );
  const isLiveSyncActive = hasActiveJobs;

  const severityCounts = useMemo(() => {
    const counts: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    for (const job of jobs) {
      for (const finding of job.findings) {
        const key = finding.severity.toLowerCase();
        counts[key] = (counts[key] ?? 0) + 1;
      }
    }
    return counts;
  }, [jobs]);

  const refreshData = useCallback(async ({ includeTargets = true, silent = false }: RefreshOptions = {}) => {
    if (refreshInFlightRef.current) {
      return false;
    }

    refreshInFlightRef.current = true;
    if (!silent) {
      setIsRefreshing(true);
    }

    try {
      let refreshedTargets = true;
      let refreshedAllowlist = true;
      let refreshedScans = true;
      let refreshedReports = true;

      const requests: Array<Promise<void>> = [];

      if (includeTargets) {
        requests.push(
          (async () => {
            const targetsRes = await fetch("/api/targets", { cache: "no-store" });
            if (!targetsRes.ok) {
              refreshedTargets = false;
              return;
            }

            const targetsPayload = (await targetsRes.json()) as { targets: Target[] };
            setTargets(targetsPayload.targets);
            setSelectedTargetId((current) => current ?? targetsPayload.targets[0]?.id ?? null);
          })(),
        );
        requests.push(
          (async () => {
            const allowlistRes = await fetch("/api/allowlist", { cache: "no-store" });
            if (!allowlistRes.ok) {
              refreshedAllowlist = false;
              return;
            }

            const allowlistPayload = (await allowlistRes.json()) as { roots: AllowlistedRoot[] };
            setAllowlistedRoots(allowlistPayload.roots);
          })(),
        );
      }

      requests.push(
        (async () => {
          const scansRes = await fetch("/api/scans", { cache: "no-store" });
          if (!scansRes.ok) {
            refreshedScans = false;
            return;
          }

          const scansPayload = (await scansRes.json()) as { jobs: Job[] };
          setJobs(scansPayload.jobs);
        })(),
      );

      requests.push(
        (async () => {
          const reportsRes = await fetch("/api/reports", { cache: "no-store" });
          if (!reportsRes.ok) {
            refreshedReports = false;
            return;
          }

          const reportsPayload = (await reportsRes.json()) as { reports: Report[] };
          setReports(reportsPayload.reports);
        })(),
      );

      await Promise.all(requests);

      if (!refreshedScans || !refreshedTargets || !refreshedAllowlist || !refreshedReports) {
        const failureMessage = includeTargets
          ? "Failed to refresh dashboard data."
          : "Failed to refresh scan results.";
        setMessage(failureMessage);
      }

      return refreshedScans && refreshedTargets && refreshedAllowlist && refreshedReports;
    } catch {
      setMessage("Failed to refresh dashboard data.");
      return false;
    } finally {
      refreshInFlightRef.current = false;
      if (!silent) {
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!hasActiveJobs) {
      return;
    }

    const bootstrapTimeout = setTimeout(() => {
      void refreshData({ includeTargets: false, silent: true });
    }, 0);

    const intervalId = setInterval(() => {
      void refreshData({ includeTargets: false, silent: true });
    }, POLL_INTERVAL_MS);

    return () => {
      clearTimeout(bootstrapTimeout);
      clearInterval(intervalId);
    };
  }, [hasActiveJobs, refreshData]);

  useEffect(() => {
    return () => {
      if (reportStatusTimeoutRef.current) {
        clearTimeout(reportStatusTimeoutRef.current);
      }
    };
  }, []);

  function showTemporaryReportStatus(messageToShow: string) {
    if (reportStatusTimeoutRef.current) {
      clearTimeout(reportStatusTimeoutRef.current);
    }

    setReportStatusMessage(messageToShow);
    reportStatusTimeoutRef.current = setTimeout(() => {
      setReportStatusMessage("");
      reportStatusTimeoutRef.current = null;
    }, 3500);
  }

  async function logout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.href = "/login";
    } finally {
      setIsLoggingOut(false);
    }
  }

  async function addTarget() {
    setMessage("");
    setIsAddingTarget(true);

    try {
      const res = await fetch("/api/targets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hostname: targetInput }),
      });

      if (!res.ok) {
        const payload = (await res.json()) as { error?: string };
        setMessage(payload.error ?? "Failed to add target");
        return;
      }

      setMessage("Target added.");
      await refreshData();
    } finally {
      setIsAddingTarget(false);
    }
  }

  async function addAllowlistRoot() {
    setMessage("");
    setIsAddingAllowlistRoot(true);

    try {
      const res = await fetch("/api/allowlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rootDomain: allowlistInput }),
      });

      if (!res.ok) {
        const payload = (await res.json()) as { error?: string };
        setMessage(payload.error ?? "Failed to authorize domain root");
        return;
      }

      setAllowlistInput("");
      setMessage("Authorized root added.");
      await refreshData();
    } finally {
      setIsAddingAllowlistRoot(false);
    }
  }

  async function enqueueScan() {
    if (!selectedTargetId) {
      setMessage("Create/select a target first.");
      return;
    }

    let options: Record<string, unknown> | undefined;
    if (scanType === "sqli" || scanType === "xss") {
      if (!zapJson.trim()) {
        setMessage("Provide ZAP baseline JSON payload.");
        return;
      }

      try {
        options = {
          reportJson: JSON.parse(zapJson),
        };
      } catch {
        setMessage("Invalid ZAP JSON payload.");
        return;
      }
    }

    setMessage("");
    setIsEnqueueing(true);

    try {
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ targetId: selectedTargetId, type: scanType, options }),
      });

      if (!res.ok) {
        const payload = (await res.json()) as { error?: string };
        setMessage(payload.error ?? "Failed to enqueue scan");
        return;
      }

      setMessage("Scan queued.");
      await refreshData({ includeTargets: false });
    } finally {
      setIsEnqueueing(false);
    }
  }

  const filteredRows = jobs.flatMap((job) =>
    job.findings
      .filter((finding) => {
        if (severityFilter !== "all" && finding.severity.toLowerCase() !== severityFilter) {
          return false;
        }
        if (sourceFilter !== "all" && finding.source.toLowerCase() !== sourceFilter) {
          return false;
        }
        if (typeFilter !== "all" && job.type !== typeFilter) {
          return false;
        }
        return true;
      })
      .map((finding) => ({ finding, job })),
  );

  async function createReport() {
    const parsedIds = reportJobIds
      .split(",")
      .map((id) => Number(id.trim()))
      .filter((id) => !Number.isNaN(id));

    if (parsedIds.length === 0) {
      setMessage("Provide at least one job id.");
      return;
    }

    setIsCreatingReport(true);
    setReportStatusMessage("");

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Dashboard Export", jobIds: parsedIds }),
      });

      if (!res.ok) {
        const payload = (await res.json()) as { error?: string };
        setMessage(payload.error ?? "Failed to create report");
        return;
      }

      await res.json();
      setMessage("");
      showTemporaryReportStatus("Report generated.");
      await refreshData({ includeTargets: false, silent: true });
    } finally {
      setIsCreatingReport(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--background)] px-4 py-4 text-[var(--foreground)] sm:px-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <header className="flex flex-col gap-4 border-b border-[var(--border)] pb-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-950">
                Defensive Security
              </h1>
              <span className="rounded-[4px] border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                Authorized only
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Manage allowed targets, queue safe checks, and export evidence.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {(isLiveSyncActive || isRefreshing) ? (
              <span className="inline-flex items-center gap-2 rounded-[4px] border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700">
                <Spinner />
                {isLiveSyncActive ? "Live sync" : "Refreshing"}
              </span>
            ) : null}
            <span className="text-sm text-slate-600">{username}</span>
            <button
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-2 disabled:opacity-60"
              onClick={logout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </header>

        <section className="grid gap-3 border-b border-[var(--border)] pb-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatLine label="Queued" value={jobs.filter((job) => job.status === "queued").length} />
          <StatLine label="Running" value={jobs.filter((job) => job.status === "running").length} />
          <StatLine label="Completed" value={jobs.filter((job) => job.status === "completed").length} />
          <StatLine
            label="Findings"
            value={jobs.reduce((acc, job) => acc + job.findings.length, 0)}
            hint={`High ${severityCounts.high} / Medium ${severityCounts.medium} / Low ${severityCounts.low}`}
          />
        </section>

        <section className="grid gap-4 lg:grid-cols-[1fr_1fr_0.8fr]">
          <Panel eyebrow="Authorized scope" title="Targets">
            <div className="space-y-4">
              <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                Authorize only domains you own or have explicit permission to test. Targets must belong to one
                of these roots before scans can run.
              </div>

              <section aria-labelledby="authorize-root-heading">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-[4px] border border-slate-300 bg-slate-50 font-mono text-[11px] font-semibold text-slate-600">
                    1
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 id="authorize-root-heading" className="text-sm font-semibold text-slate-950">
                      Authorize a domain root
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      Add the registrable domain first, for example <span className="font-mono">example.com</span>.
                      Subdomains such as <span className="font-mono">app.example.com</span> will then be allowed.
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-slate-950 transition placeholder:text-slate-400 focus:border-blue-500 focus:outline-2 disabled:bg-slate-100"
                    value={allowlistInput}
                    onChange={(event) => setAllowlistInput(event.target.value)}
                    disabled={isAddingAllowlistRoot}
                    placeholder="example.com"
                    aria-label="Domain root to authorize"
                  />
                  <button
                    className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-2 disabled:opacity-60"
                    onClick={addAllowlistRoot}
                    disabled={isAddingAllowlistRoot}
                  >
                    {isAddingAllowlistRoot ? "Authorizing" : "Authorize root"}
                  </button>
                </div>

                <div className="mt-3 overflow-hidden rounded-md border border-[var(--border)]">
                  <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2">
                    <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
                      Authorized roots
                    </p>
                    <p className="text-xs text-slate-500">{allowlistedRoots.length} total</p>
                  </div>
                  <ul className="max-h-32 overflow-y-auto divide-y divide-slate-100">
                    {allowlistedRoots.map((root) => (
                      <li
                        key={`${root.source}-${root.rootDomain}`}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 text-xs"
                      >
                        <span className="truncate font-mono text-slate-800">{root.rootDomain}</span>
                        <span
                          className={`rounded-[4px] border px-1.5 py-0.5 font-medium ${
                            root.source === "built-in"
                              ? "border-slate-200 bg-slate-50 text-slate-500"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {root.source === "built-in" ? "Built in" : "Added"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              <section className="border-t border-[var(--border)] pt-4" aria-labelledby="add-target-heading">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-[4px] border border-slate-300 bg-slate-50 font-mono text-[11px] font-semibold text-slate-600">
                    2
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 id="add-target-heading" className="text-sm font-semibold text-slate-950">
                      Add a target hostname
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      Add the exact hostname you want to scan after its root appears above.
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-slate-950 transition placeholder:text-slate-400 focus:border-blue-500 focus:outline-2 disabled:bg-slate-100"
                    value={targetInput}
                    onChange={(event) => setTargetInput(event.target.value)}
                    disabled={isAddingTarget}
                    placeholder="www.example.com"
                    aria-label="Target hostname"
                  />
                  <button
                    className="rounded-md bg-slate-950 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-2 disabled:opacity-60"
                    onClick={addTarget}
                    disabled={isAddingTarget}
                  >
                    {isAddingTarget ? "Adding" : "Add target"}
                  </button>
                </div>

                <div className="mt-3 max-h-52 overflow-y-auto border-t border-[var(--border)] pt-2">
                  {targets.length === 0 ? (
                    <p className="py-4 text-sm text-slate-500">
                      No targets yet. Authorize a root, then add a hostname under it.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {targets.map((target) => (
                        <li key={target.id}>
                          <button
                            className={`w-full rounded-[4px] border px-2.5 py-2 text-left text-sm transition focus:outline-2 ${
                              selectedTargetId === target.id
                                ? "border-blue-300 bg-blue-50 text-blue-900"
                                : "border-transparent text-slate-700 hover:border-[var(--border)] hover:bg-slate-50"
                            }`}
                            onClick={() => setSelectedTargetId(target.id)}
                            disabled={isAddingTarget || isEnqueueing}
                          >
                            <span className="block truncate font-medium">{target.hostname}</span>
                            <span className="block truncate text-xs text-slate-500">
                              Authorized by {target.rootDomain}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          </Panel>

          <Panel eyebrow="Scan queue" title="Queue scan">
            <div className="space-y-3 text-sm">
              <label className="block font-medium text-slate-800">
                Scan type
                <select
                  className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-slate-950 transition focus:border-blue-500 focus:outline-2 disabled:bg-slate-100"
                  value={scanType}
                  onChange={(event) => setScanType(event.target.value as SelectableScanType)}
                  disabled={isEnqueueing}
                >
                  <option value="port">Port scan (safe ports)</option>
                  <option value="subdomain">Subdomain scan (passive + DNS)</option>
                  <option value="sqli">SQL injection scan (ZAP JSON)</option>
                  <option value="xss">XSS scan (ZAP JSON)</option>
                </select>
              </label>
              {(scanType === "sqli" || scanType === "xss") ? (
                <label className="block font-medium text-slate-800">
                  ZAP baseline JSON
                  <textarea
                    className="mt-1.5 h-24 w-full resize-y rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-xs text-slate-950 transition placeholder:text-slate-400 focus:border-blue-500 focus:outline-2 disabled:bg-slate-100"
                    placeholder='{"site":[{"alerts":[...]}]}'
                    value={zapJson}
                    onChange={(event) => setZapJson(event.target.value)}
                    disabled={isEnqueueing}
                  />
                </label>
              ) : null}
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  className="rounded-md bg-slate-950 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-2 disabled:opacity-60"
                  onClick={enqueueScan}
                  disabled={isEnqueueing}
                >
                  {isEnqueueing ? "Queueing" : "Queue scan"}
                </button>
                <button
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-2 disabled:opacity-60"
                  onClick={() => void refreshData()}
                  disabled={isRefreshing}
                >
                  {isRefreshing ? "Refreshing" : "Refresh"}
                </button>
              </div>
            </div>
          </Panel>

          <Panel eyebrow="Export" title="Reports">
            <p className="text-sm leading-6 text-slate-600">Generate an evidence report from completed job ids.</p>
            <label className="mt-3 block text-sm font-medium text-slate-800">
              Job ids
              <input
                className="mt-1.5 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-slate-950 transition placeholder:text-slate-400 focus:border-blue-500 focus:outline-2 disabled:bg-slate-100"
                placeholder="1, 2, 3"
                value={reportJobIds}
                onChange={(event) => setReportJobIds(event.target.value)}
                disabled={isCreatingReport}
              />
            </label>
            <button
              className="mt-3 w-full rounded-md bg-slate-950 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-2 disabled:opacity-60"
              onClick={createReport}
              disabled={isCreatingReport}
            >
              {isCreatingReport ? "Generating" : "Generate report"}
            </button>
          </Panel>
        </section>

        {(reportStatusMessage || message) ? (
          <section className="space-y-2" aria-live="polite">
            {reportStatusMessage ? (
              <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                {reportStatusMessage}
              </p>
            ) : null}
            {message ? (
              <p className="rounded-md border border-slate-200 bg-[var(--surface)] px-3 py-2 text-sm text-slate-700">
                {message}
              </p>
            ) : null}
          </section>
        ) : null}

        <section className="rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          <div className="flex flex-col gap-3 border-b border-[var(--border)] p-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Findings</h2>
              <p className="mt-1 text-sm text-slate-600">Review normalized results across recent scan jobs.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 lg:min-w-[520px]">
              <select
                className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-2"
                value={severityFilter}
                onChange={(event) => setSeverityFilter(event.target.value)}
                aria-label="Filter findings by severity"
              >
                <option value="all">Severity: all</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
                <option value="info">Info</option>
              </select>
              <select
                className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-2"
                value={sourceFilter}
                onChange={(event) => setSourceFilter(event.target.value)}
                aria-label="Filter findings by source"
              >
                <option value="all">Source: all</option>
                <option value="port_scan">Port Scan</option>
                <option value="subdomain_scan">Subdomain Scan</option>
                <option value="sqli_scan">SQL Injection Scan</option>
                <option value="xss_scan">XSS Scan</option>
                <option value="zap_baseline">ZAP Baseline</option>
              </select>
              <select
                className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-2"
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
                aria-label="Filter findings by scan type"
              >
                <option value="all">Type: all</option>
                <option value="port">Port</option>
                <option value="subdomain">Subdomain</option>
                <option value="sqli">SQL Injection</option>
                <option value="xss">XSS</option>
                <option value="zap_baseline">ZAP Baseline</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--surface-muted)] text-xs uppercase tracking-[0.08em] text-slate-500">
                <tr className="border-b border-[var(--border)] text-left">
                  <th className="px-4 py-2.5 font-medium">Job</th>
                  <th className="px-4 py-2.5 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Target</th>
                  <th className="px-4 py-2.5 font-medium">Severity</th>
                  <th className="px-4 py-2.5 font-medium">Title</th>
                  <th className="px-4 py-2.5 font-medium">Source</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td className="px-4 py-10 text-center text-sm text-slate-500" colSpan={6}>
                      No findings match these filters. Queue a scan or adjust the filters.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map(({ finding, job }) => (
                    <tr key={finding.id} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">#{job.id}</td>
                      <td className="px-4 py-3 text-slate-700">{formatScanType(job.type)}</td>
                      <td className="max-w-64 truncate px-4 py-3 text-slate-700">{job.target.hostname}</td>
                      <td className="px-4 py-3">
                        <SeverityBadge severity={finding.severity} />
                      </td>
                      <td className="min-w-72 px-4 py-3 font-medium text-slate-900">{finding.title}</td>
                      <td className="px-4 py-3 text-slate-600">{formatSource(finding.source)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          <div className="border-b border-[var(--border)] p-4">
            <h2 className="text-base font-semibold text-slate-950">Generated reports</h2>
            <p className="mt-1 text-sm text-slate-600">Download previously generated evidence exports.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--surface-muted)] text-xs uppercase tracking-[0.08em] text-slate-500">
                <tr className="border-b border-[var(--border)] text-left">
                  <th className="px-4 py-2.5 font-medium">Report</th>
                  <th className="px-4 py-2.5 font-medium">Title</th>
                  <th className="px-4 py-2.5 font-medium">Created</th>
                  <th className="px-4 py-2.5 font-medium">Job ids</th>
                  <th className="px-4 py-2.5 font-medium">HTML</th>
                  <th className="px-4 py-2.5 font-medium">JSON</th>
                </tr>
              </thead>
              <tbody>
                {reports.length === 0 ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-slate-500" colSpan={6}>
                      No reports yet. Generate a report from completed job ids.
                    </td>
                  </tr>
                ) : (
                  reports.map((report) => (
                    <tr key={report.id} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">#{report.id}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{report.title}</td>
                      <td className="px-4 py-3 text-slate-600">{new Date(report.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3 text-slate-600">{report.jobIds.join(", ")}</td>
                      <td className="px-4 py-3">
                        <a
                          className="rounded-[4px] border border-[var(--border)] px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-2"
                          href={`/api/reports/${report.id}?format=html`}
                        >
                          Download
                        </a>
                      </td>
                      <td className="px-4 py-3">
                        <a
                          className="rounded-[4px] border border-[var(--border)] px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-2"
                          href={`/api/reports/${report.id}?format=json`}
                        >
                          Download
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}

function Panel({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">{eyebrow}</p>
      <h2 className="mt-1.5 text-base font-semibold text-slate-950">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function StatLine({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <p className="font-mono text-xl font-semibold tracking-tight text-slate-950">{value}</p>
      </div>
      {hint ? <p className="mt-1 truncate text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const key = severity.toLowerCase();
  const className =
    key === "critical" || key === "high"
      ? "border-red-200 bg-red-50 text-red-700"
      : key === "medium"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : key === "low"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <span className={`inline-flex rounded-[4px] border px-2 py-0.5 text-xs font-medium ${className}`}>
      {severity}
    </span>
  );
}

function formatScanType(type: Job["type"]) {
  const labels: Record<Job["type"], string> = {
    port: "Port",
    subdomain: "Subdomain",
    sqli: "SQL injection",
    xss: "XSS",
    zap_baseline: "ZAP baseline",
  };

  return labels[type];
}

function formatSource(source: string) {
  return source
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function Spinner() {
  return (
    <span
      className="inline-block size-3 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden="true"
    />
  );
}
