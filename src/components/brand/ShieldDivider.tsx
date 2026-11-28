export function ShieldDivider({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-1 w-24 overflow-hidden rounded-full ${className}`}
    >
      <span className="h-full flex-1 bg-navy-800" />
      <span className="h-full w-4 bg-gold-500" />
      <span className="h-full flex-1 bg-crimson-700" />
    </div>
  );
}
