export function ResultSkeleton() {
  return (
    <div className="surface animate-pulse p-4 sm:p-5">
      <div className="flex gap-4">
        <div className="size-16 shrink-0 rounded-full bg-slate-200 dark:bg-white/10" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-white/10" />
          <div className="h-3 w-2/5 rounded bg-slate-200 dark:bg-white/10" />
          <div className="h-3 w-3/5 rounded bg-slate-200 dark:bg-white/10" />
          <div className="h-3 w-full rounded bg-slate-200 dark:bg-white/10" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, index) => (
        <ResultSkeleton key={index} />
      ))}
    </div>
  );
}
