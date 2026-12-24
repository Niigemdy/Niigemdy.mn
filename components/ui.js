export function Bar({ value, max, tone = 'bar-accent', className = '' }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div
      className={`h-2 overflow-hidden rounded-full bar-track ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div className={`h-full rounded-full transition-[width] duration-500 ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export const Skeleton = ({ className = 'h-64' }) => (
  <div className={`card animate-pulse ${className}`} style={{ background: 'var(--surface-2)' }} />
);
