import type { ReactNode } from 'react';
import { Check, X, Minus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

/** One-tap scenario buttons. */
export function Presets<T>({ items, onPick, active }: { items: { label: string; v: T }[]; onPick: (v: T) => void; active?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5" aria-label="Preset scenarios">
      <span className="self-center text-xs text-muted-foreground">Try:</span>
      {items.map((p) => (
        <Button key={p.label} variant={active === p.label ? 'outline' : 'soft'} className={cn('px-3 py-1 text-xs', active === p.label && 'border-primary')} onClick={() => onPick(p.v)}>
          {p.label}
        </Button>
      ))}
    </div>
  );
}

/** Tick box styled as a row. */
export function Tick({ on, onClick, label, hint }: { on: boolean; onClick: () => void; label: ReactNode; hint?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn('flex w-full min-w-0 items-start gap-2 rounded-lg border px-2 py-1.5 text-left text-sm transition', on ? 'border-primary bg-primary/10' : 'hover:bg-muted')}
    >
      <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border', on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40')}>
        {on && <Check className="h-3 w-3" />}
      </span>
      <span className="min-w-0 flex-1">
        {label}
        {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
      </span>
    </button>
  );
}

/** Yes / no / discuss mark with icon and text (color is never the only signal). */
export function MarkBadge({ mark }: { mark: 'yes' | 'no' | 'ask' }) {
  const cfg = {
    yes: { Icon: Check, text: 'Yes', cls: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200' },
    no: { Icon: X, text: 'No', cls: 'bg-rose-500/15 text-rose-800 dark:text-rose-200' },
    ask: { Icon: Minus, text: 'Discuss', cls: 'bg-amber-500/15 text-amber-900 dark:text-amber-200' },
  }[mark];
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium', cfg.cls)}>
      <cfg.Icon className="h-3 w-3" aria-hidden />
      {cfg.text}
    </span>
  );
}

/** Small "varies by state" badge. */
export function Varies({ children = 'Varies by state' }: { children?: ReactNode }) {
  return <span className="inline-flex items-center rounded-md border border-amber-500/50 bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-900 dark:text-amber-200">{children}</span>;
}
