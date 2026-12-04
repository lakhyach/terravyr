export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50">
      <div className="flex flex-col items-center gap-4">
        <div className="size-10 animate-spin rounded-full border-4 border-zinc-200 border-t-green-600" />
        <p className="text-sm text-zinc-500">Loading Terravyr…</p>
      </div>
    </div>
  );
}
