export function CalculatorSkeleton({ label }: { label: string }) {
  return (
    <section
      aria-label={`Loading ${label}`}
      className="card-surface p-4 sm:p-6"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-4">
          <div className="h-11 rounded-xl bg-muted/70" />
          <div className="h-11 rounded-xl bg-muted/70" />
          <div className="h-11 rounded-xl bg-muted/70" />
          <div className="h-12 rounded-xl bg-muted/70" />
        </div>
        <div className="rounded-2xl border border-border-subtle bg-paper-2/75 p-5 space-y-4">
          <div className="h-28 rounded-xl bg-card border border-border-subtle" />
          <div className="h-36 rounded-xl bg-card border border-border-subtle" />
        </div>
      </div>
    </section>
  );
}
