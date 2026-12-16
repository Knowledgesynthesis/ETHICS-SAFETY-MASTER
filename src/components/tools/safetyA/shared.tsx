import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export function Presets<T>({ items, onPick, label = 'Presets' }: { items: { label: string; v: T }[]; onPick: (v: T) => void; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      <span className="text-xs text-muted-foreground">{label}:</span>
      {items.map((p) => (
        <Button key={p.label} variant="soft" className="px-3 py-1 text-xs" onClick={() => onPick(p.v)}>{p.label}</Button>
      ))}
    </div>
  );
}

export function Pill({ children, hue, className }: { children: ReactNode; hue: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', className)} style={{ background: `hsl(${hue} 70% 50% / .15)`, color: `hsl(${hue} 65% 38%)` }}>
      <span className="dark:brightness-150">{children}</span>
    </span>
  );
}

export const STRENGTH_HUE = { stronger: 150, intermediate: 45, weaker: 0, blame: 280 } as const;
export const STRENGTH_LABEL = { stronger: 'Stronger', intermediate: 'Intermediate', weaker: 'Weaker', blame: 'Not a system action' } as const;

export function YesNo({ label, value, onChange, disabled, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean; hint?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm', disabled && 'opacity-45')}>
      <span className="min-w-0 flex-1">
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <span className="flex shrink-0 gap-1" role="radiogroup" aria-label={label}>
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={value === v}
            disabled={disabled}
            onClick={() => onChange(v)}
            className={cn('rounded-lg px-3 py-1 text-xs font-semibold transition', value === v ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground')}
          >
            {v ? 'Yes' : 'No'}
          </button>
        ))}
      </span>
    </div>
  );
}
