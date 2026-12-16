import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/** One-tap preset scenario buttons. */
export function Presets<T extends string>({ items, active, onPick, label = 'Classic vignettes' }: {
  items: { id: T; label: string }[]; active?: T | null; onPick: (id: T) => void; label?: string;
}) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={active === p.id}
            onClick={() => onPick(p.id)}
            className={cn('rounded-full border px-3 py-1 text-xs font-medium transition sm:text-sm', active === p.id ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted')}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Small pressable chip with a tick. */
export function Chip({ on, onClick, children, hue }: { on: boolean; onClick: () => void; children: ReactNode; hue?: number }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition sm:text-sm', on ? 'border-transparent' : 'text-muted-foreground hover:bg-muted')}
      style={on && hue !== undefined ? { background: `hsl(${hue} 70% 50% / .15)`, borderColor: `hsl(${hue} 60% 50% / .6)` } : undefined}
    >
      <span className={cn('grid h-3.5 w-3.5 place-items-center rounded-full border', on ? 'border-current bg-current' : 'border-muted-foreground/40')}>
        {on && <Check className="h-2.5 w-2.5 text-background" strokeWidth={3} />}
      </span>
      {children}
    </button>
  );
}

/** "Varies by state" badge. */
export function VariesBadge({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return <span className="ml-1 inline-flex items-center rounded-md border border-amber-500/50 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-200">Varies by state</span>;
}

/** Section label. */
export function Label({ children }: { children: ReactNode }) {
  return <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</div>;
}
