export default function DashboardLoading() {
  return (
    <main className="min-h-screen bg-[var(--background)] px-4 py-4 text-[var(--foreground)] sm:px-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <div className="h-16 animate-pulse border-b border-[var(--border)] bg-slate-100" />
        <div className="grid gap-3 border-b border-[var(--border)] pb-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-20 animate-pulse rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-sm"
            />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr_0.8fr]">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-72 animate-pulse rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-sm"
            />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-sm" />
        <div className="h-56 animate-pulse rounded-md border border-[var(--border)] bg-[var(--surface)] shadow-sm" />
      </div>
    </main>
  );
}
