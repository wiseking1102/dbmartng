export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse space-y-4 px-4 py-16" aria-busy="true">
      <div className="h-8 w-1/3 rounded-lg bg-gray-200" />
      <div className="h-40 rounded-2xl bg-gray-200" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="h-32 rounded-2xl bg-gray-200" />
        <div className="h-32 rounded-2xl bg-gray-200" />
        <div className="h-32 rounded-2xl bg-gray-200" />
      </div>
    </div>
  );
}
