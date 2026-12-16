import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

/** One-tap scenario loaders. */
export function Presets<T>({ items, onPick, label = 'Try a case' }: { items: { label: string; v: T }[]; onPick: (v: T) => void; label?: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-xs font-medium text-muted-foreground">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((p) => (
          <Button key={p.label} variant="soft" className="px-3 py-1 text-xs" onClick={() => onPick(p.v)}>{p.label}</Button>
        ))}
      </div>
    </div>
  );
}

/** A checkbox row as a pressable button. */
export function Tick({ on, onClick, label, hint, tone }: { on: boolean; onClick: () => void; label: ReactNode; hint?: string; tone?: 'stop' }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'flex w-full min-w-0 items-start gap-2 rounded-lg border px-2 py-1.5 text-left text-sm transition',
        on ? (tone === 'stop' ? 'border-rose-500/60 bg-rose-500/10' : 'border-primary bg-primary/10') : 'hover:bg-muted',
      )}
    >
      <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border', on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40')}>
        {on && <Check className="h-3 w-3" />}
      </span>
      <span className="min-w-0 flex-1">
        <span>{label}</span>
        {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
      </span>
    </button>
  );
}

/** Small monospace chip for a regulation citation. */
export function Chip({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-md border bg-muted/60 px-1.5 py-0.5 font-mono text-[11px]">{children}</span>;
}

/** Format an ISO date as "Mon D, YYYY" in UTC. */
export function DateText({ iso }: { iso: string }) {
  const d = new Date(`${iso}T00:00:00Z`);
  return <>{d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</>;
}
