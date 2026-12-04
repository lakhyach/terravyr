/**
 * DashboardSkeleton — the single, unified loading state for every authenticated
 * dashboard route. It mirrors the AppShell chrome exactly (280px sidebar,
 * lg:pl-[280px] content offset, sticky 20-height header, px-6/md:px-10 main
 * padding) so there is zero layout shift when the real page streams in.
 *
 * Every dashboard `loading.tsx` should render <DashboardSkeleton /> with no
 * variation, so all routes load identically.
 */

function DarkBar({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-zinc-200/80 ${className ?? ""}`} />;
}

function CardBar({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-zinc-200/80 ${className ?? ""}`} />;
}

function MetricCardSkeleton() {
  return (
    <div className="rounded-sm border border-zinc-100 bg-white p-6">
      <CardBar className="mb-3 h-3 w-24" />
      <CardBar className="mb-2 h-8 w-16" />
      <CardBar className="h-3 w-32" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div
      className="cinematic-app-shell min-h-screen bg-[#f7f8f4] text-zinc-950"
      data-active="/dashboard"
      aria-busy="true"
      aria-label="Loading"
    >
      {/* Sidebar */}
      <aside className="absolute inset-y-0 left-0 z-40 hidden w-[280px] border-r border-zinc-200 bg-white text-zinc-950 lg:block">
        <div className="flex h-dvh min-h-0 flex-col px-6 py-5">
          <DarkBar className="h-8 w-32" />
          <DarkBar className="mt-3 h-3 w-40" />
          <nav className="mt-8 flex flex-col gap-1">
            {Array.from({ length: 9 }).map((_, i) => (
              <DarkBar key={i} className="h-10 w-full" />
            ))}
          </nav>
          <div className="mt-auto">
            <DarkBar className="h-16 w-full" />
          </div>
        </div>
      </aside>

      {/* Content column */}
      <div className="lg:pl-[280px]">
        {/* Header */}
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-zinc-200 bg-[#f7f8f4]/90 px-6 backdrop-blur-2xl md:px-10">
          <div>
            <DarkBar className="mb-2 h-2.5 w-28" />
            <DarkBar className="h-3.5 w-44" />
          </div>
          <div className="flex items-center gap-3">
            <DarkBar className="hidden h-8 w-28 rounded-full md:block" />
            <DarkBar className="size-10 rounded-full" />
            <DarkBar className="size-10 rounded-full" />
          </div>
        </header>

        {/* Main */}
        <main className="relative z-10 px-6 py-8 md:px-10 lg:py-12">
          {/* Page header */}
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardBar className="mb-3 h-2.5 w-24 bg-zinc-200/80" />
              <CardBar className="mb-3 h-9 w-72 max-w-full bg-zinc-200/80" />
              <CardBar className="h-4 w-96 max-w-full bg-zinc-200/60" />
            </div>
            <CardBar className="h-11 w-40 rounded-full bg-zinc-200/80" />
          </div>

          {/* Metric row */}
          <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <MetricCardSkeleton key={i} />
            ))}
          </div>

          {/* Content area */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="overflow-hidden rounded-sm border border-zinc-100 bg-white">
                <div className="grid grid-cols-5 gap-4 border-b border-zinc-100 px-6 py-3.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <CardBar key={i} className="h-3 w-20" />
                  ))}
                </div>
                {Array.from({ length: 7 }).map((_, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-5 items-center gap-4 border-b border-zinc-50 px-6 py-4 last:border-0"
                  >
                    <div className="flex items-center gap-3">
                      <CardBar className="size-8 rounded-full" />
                      <CardBar className="h-4 w-24" />
                    </div>
                    <CardBar className="h-4 w-20" />
                    <CardBar className="h-6 w-16 rounded-full" />
                    <CardBar className="h-4 w-20" />
                    <CardBar className="h-8 w-20 rounded-full" />
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              <div className="rounded-sm border border-zinc-100 bg-white p-6">
                <CardBar className="mb-4 h-4 w-32" />
                <CardBar className="h-40 w-full" />
              </div>
              <div className="rounded-sm border border-zinc-100 bg-white p-6">
                <CardBar className="mb-4 h-4 w-28" />
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="mb-3 flex items-center gap-3 last:mb-0">
                    <CardBar className="size-8 rounded-full" />
                    <div className="flex-1">
                      <CardBar className="mb-1.5 h-3.5 w-32" />
                      <CardBar className="h-3 w-20" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default DashboardSkeleton;
