export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Wird geladen">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-44 w-full rounded-[var(--r-card)]" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-40 rounded-[var(--r-card)]" />
        <Skeleton className="h-40 rounded-[var(--r-card)]" />
      </div>
    </div>
  );
}
