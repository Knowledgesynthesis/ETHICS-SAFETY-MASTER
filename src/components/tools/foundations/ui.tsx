import { cn } from '@/lib/utils';

/** Row of preset chips; the active one is pressed. */
export function Presets<T extends string>({ label, value, options, onPick }: { label: string; value: T | null; options: { v: T; l: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-xs font-medium text-muted-foreground">{label}</div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            aria-pressed={value === o.v}
            onClick={() => onPick(o.v)}
            className={cn('rounded-full border px-3 py-1 text-xs font-medium transition', value === o.v ? 'border-primary bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}
          >
            {o.l}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Small "what to do next" line. */
export function Next({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-sm"><span className="font-semibold">Next step: </span>{children}</p>;
}
