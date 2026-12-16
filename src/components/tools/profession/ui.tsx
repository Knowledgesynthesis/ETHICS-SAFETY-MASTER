import { cn } from '@/lib/utils';

/** Row of preset buttons shared by the profession tools. */
export function Presets<T>({ items, active, onPick, label = 'Presets' }: { items: { label: string; v: T }[]; active?: number; onPick: (v: T, i: number) => void; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      <span className="mr-1 text-xs font-medium text-muted-foreground">{label}:</span>
      {items.map((p, i) => (
        <button
          key={p.label}
          type="button"
          onClick={() => onPick(p.v, i)}
          aria-pressed={active === i}
          className={cn('rounded-full border px-3 py-1 text-xs font-medium transition', active === i ? 'border-primary bg-primary/10' : 'hover:bg-muted')}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

const pill: Record<'ok' | 'warn' | 'stop' | 'info', string> = {
  ok: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200',
  warn: 'bg-amber-500/15 text-amber-800 dark:text-amber-200',
  stop: 'bg-rose-500/15 text-rose-800 dark:text-rose-200',
  info: 'bg-sky-500/15 text-sky-800 dark:text-sky-200',
};
/** Small colored label. */
export function Pill({ tone, children }: { tone: 'ok' | 'warn' | 'stop' | 'info'; children: React.ReactNode }) {
  return <span className={cn('inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold', pill[tone])}>{children}</span>;
}
