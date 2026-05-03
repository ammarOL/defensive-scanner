import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-[var(--background)] px-4 py-6 text-[var(--foreground)] sm:px-6">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-5xl items-center">
        <section className="grid w-full overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-sm md:grid-cols-[1.08fr_0.92fr]">
          <div className="border-b border-[var(--border)] bg-[var(--surface-muted)] p-6 sm:p-8 md:border-b-0 md:border-r">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">Authorized scope</p>
            <h1 className="mt-5 max-w-xl text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
              Defensive Security Dashboard
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">
              Queue safe checks for allowed domains, review findings, and export reports from a single restrained workspace.
            </p>
            <div className="mt-8 grid gap-3 text-sm text-slate-700">
              <div className="flex items-start gap-3 border-t border-[var(--border)] pt-3">
                <span className="mt-1 size-1.5 rounded-full bg-blue-600" aria-hidden="true" />
                <p>Targets must match the configured allowlist before scans can run.</p>
              </div>
              <div className="flex items-start gap-3 border-t border-[var(--border)] pt-3">
                <span className="mt-1 size-1.5 rounded-full bg-blue-600" aria-hidden="true" />
                <p>Port checks, passive subdomain checks, and ZAP baseline findings stay visible in one flow.</p>
              </div>
              <div className="flex items-start gap-3 border-t border-[var(--border)] pt-3">
                <span className="mt-1 size-1.5 rounded-full bg-blue-600" aria-hidden="true" />
                <p>Reports export clean evidence for authorized review.</p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <div className="mb-7">
              <h2 className="text-base font-semibold text-slate-950">Sign in</h2>
              <p className="mt-1 text-sm text-slate-600">Use the demo credentials to open the workspace.</p>
            </div>
            <LoginForm />
          </div>
        </section>
      </div>
    </main>
  );
}
