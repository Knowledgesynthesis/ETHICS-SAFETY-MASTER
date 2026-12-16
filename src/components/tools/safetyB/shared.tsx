import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { pct } from '@/lib/clinical/safetyB';

/** Row of preset buttons; the active one is highlighted. */
export function Presets<T>({ items, onPick, active, label = 'Presets' }: { items: { label: string; v: T }[]; onPick: (v: T, i: number) => void; active?: number; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label}>
      <span className="text-xs text-muted-foreground">{label}:</span>
      {items.map((p, i) => (
        <Button key={p.label} variant={active === i ? 'primary' : 'soft'} className="px-3 py-1 text-xs" aria-pressed={active === i} onClick={() => onPick(p.v, i)}>{p.label}</Button>
      ))}
    </div>
  );
}

/** Small colored label. */
export function Tag({ children, hue, className }: { children: ReactNode; hue: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', className)} style={{ background: `hsl(${hue} 70% 50% / .15)`, color: `hsl(${hue} 65% 38%)` }}>
      <span className="dark:brightness-150">{children}</span>
    </span>
  );
}

/** Horizontal meter drawn in SVG (0-1). */
export function Meter({ value, hue, label }: { value: number; hue: number; label: string }) {
  const w = Math.max(0, Math.min(1, value)) * 200;
  return (
    <svg viewBox="0 0 240 16" className="w-full h-auto" role="img" aria-label={`${label}: ${pct(value)}`}>
      <rect x="0" y="3" width="200" height="10" rx="5" className="fill-muted" />
      <rect x="0" y="3" width={w} height="10" rx="5" fill={`hsl(${hue} 70% 50%)`} />
      <text x="206" y="12" fontSize="10" fill="currentColor">{pct(value)}</text>
    </svg>
  );
}
