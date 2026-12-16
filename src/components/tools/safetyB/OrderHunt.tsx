import { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Slider, Verdict } from '@/components/ui/Controls';
import { cn } from '@/lib/utils';
import { ERR_INFO, ORDER_SHEETS, lbAsKgDose, lbToKg, scoreHunt, segKey, type ErrKind } from '@/lib/clinical/safetyB';
import { Frame, Stat } from '../Frame';
import { Presets, Tag } from './shared';

export function OrderHunt() {
  const [si, setSi] = useState(0);
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState(false);
  const [lb, setLb] = useState(26);
  const sheet = ORDER_SHEETS[si];
  const sc = useMemo(() => scoreHunt(sheet, flags), [sheet, flags]);

  const pick = (i: number) => { setSi(i); setFlags(new Set()); setChecked(false); };
  const toggle = (k: string) => {
    if (checked) return;
    const n = new Set(flags);
    if (n.has(k)) n.delete(k); else n.add(k);
    setFlags(n);
  };
  const found: { k: string; kind: ErrKind; text: string; hit: boolean }[] = [];
  sheet.lines.forEach((l, li) => l.forEach((s, j) => { if (s.err) found.push({ k: segKey(li, j), kind: s.err, text: s.t, hit: flags.has(segKey(li, j)) }); }));
  const calc = lbAsKgDose(15, lb);

  const bars = [
    { label: 'Found', v: sc.hits, hue: 150 },
    { label: 'Missed', v: sc.misses, hue: 0 },
    { label: 'False flags', v: sc.falseFlags, hue: 40 },
  ];
  const maxV = Math.max(sc.total, 1);

  return (
    <Frame id="order-hunt" title="Spot the error: order sheet" sub="Tap every part of an order that could be misread. Then check your hunt." src={['sb-tjc-dnu', 'sb-ismp-abbr', 'sb-sea39']}>
      <Presets items={ORDER_SHEETS.map((s) => ({ label: s.label, v: s.id }))} active={si} onPick={(_, i) => pick(i)} label="Order sheet" />

      <div className="mt-3 rounded-xl border bg-background p-3 font-mono text-[13px] leading-7 sm:text-sm">
        <div className="mb-2 border-b pb-1 font-sans text-xs text-muted-foreground">{sheet.header}</div>
        <ol className="space-y-0.5">
          {sheet.lines.map((line, li) => (
            <li key={li} className="flex flex-wrap items-baseline">
              <span className="mr-2 w-5 shrink-0 text-right text-xs text-muted-foreground">{li + 1}</span>
              <span className="min-w-0 flex-1 break-words">
                {line.map((s, j) => {
                  const k = segKey(li, j);
                  const on = flags.has(k);
                  const show = checked && (s.err || on);
                  return (
                    <button
                      key={j}
                      type="button"
                      onClick={() => toggle(k)}
                      aria-pressed={on}
                      className={cn(
                        'rounded px-0.5 text-left transition',
                        !checked && 'hover:bg-muted',
                        on && !checked && 'bg-amber-400/30 ring-1 ring-amber-500',
                        show && s.err && on && 'bg-emerald-500/20 ring-1 ring-emerald-600',
                        show && s.err && !on && 'bg-rose-500/20 ring-1 ring-rose-600',
                        show && !s.err && on && 'line-through decoration-amber-600',
                      )}
                    >
                      {s.t}
                    </button>
                  );
                })}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {!checked ? (
          <Button onClick={() => setChecked(true)}><Search className="h-4 w-4" /> Check my hunt ({flags.size} flagged)</Button>
        ) : (
          <Button variant="outline" onClick={() => pick(si)}><RotateCcw className="h-4 w-4" /> Try again</Button>
        )}
      </div>

      {checked && (
        <div className="fade-in mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_1.2fr]">
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Found" value={`${sc.hits}/${sc.total}`} tone="hsl(150 60% 38%)" />
              <Stat label="Missed" value={sc.misses} tone="hsl(0 70% 50%)" />
              <Stat label="Score" value={`${Math.round(sc.pct * 100)}%`} />
            </div>
            <svg viewBox="0 0 300 90" className="w-full h-auto" role="img" aria-label={`Found ${sc.hits}, missed ${sc.misses}, false flags ${sc.falseFlags}`}>
              {bars.map((b, i) => (
                <g key={b.label} transform={`translate(0 ${i * 28 + 4})`}>
                  <text x="0" y="14" fontSize="11" fill="currentColor">{b.label}</text>
                  <rect x="80" y="4" width="190" height="14" rx="4" className="fill-muted" />
                  <rect x="80" y="4" width={(Math.min(b.v, maxV) / maxV) * 190} height="14" rx="4" fill={`hsl(${b.hue} 70% 50%)`} />
                  <text x="276" y="15" fontSize="11" fill="currentColor">{b.v}</text>
                </g>
              ))}
            </svg>
          </div>
          <Verdict tone={sc.misses === 0 && sc.falseFlags === 0 ? 'ok' : sc.misses <= 1 ? 'warn' : 'stop'} title={sc.misses === 0 ? (sc.falseFlags ? 'Every hazard found, plus some clean text flagged' : 'Every hazard found') : `${sc.misses} hazard${sc.misses > 1 ? 's' : ''} would reach the next reader`}>
            Score = hazards found minus clean text flagged. Each hazard below shows why it is dangerous and the safe way to write it.
          </Verdict>
          <ul className="space-y-2" aria-live="polite">
            {found.map((f) => {
              const info = ERR_INFO[f.kind];
              return (
                <li key={f.k} className={cn('rounded-xl border p-2.5 text-sm', f.hit ? 'border-emerald-500/40' : 'border-rose-500/40')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-muted px-1.5">{f.text}</code>
                    <Tag hue={f.hit ? 150 : 0}>{f.hit ? 'found' : 'missed'}</Tag>
                    <Tag hue={info.tjc ? 260 : 200}>{info.tjc ? 'TJC Do Not Use' : 'ISMP / pediatric'}</Tag>
                    <Cite ids={info.src} />
                  </div>
                  <p className="mt-1"><span className="font-semibold">{info.label}:</span> {info.hazard}</p>
                  <p className="text-emerald-700 dark:text-emerald-300"><span className="font-semibold">Safe form:</span> {info.safe}</p>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {si === 1 && (
        <div className="mt-4 rounded-xl bg-muted/50 p-3">
          <div className="mb-2 text-sm font-semibold">What pounds in the kilogram field does (acetaminophen 15 mg/kg)</div>
          <Slider label="Weight the parent gave" value={lb} min={10} max={80} unit=" lb" onChange={setLb} />
          <svg viewBox="0 0 300 70" className="mt-2 w-full h-auto" role="img" aria-label={`Intended ${calc.intended.toFixed(0)} mg, given ${calc.given.toFixed(0)} mg`}>
            <text x="0" y="14" fontSize="11" fill="currentColor">Intended ({lbToKg(lb).toFixed(1)} kg)</text>
            <rect x="0" y="20" width={(calc.intended / (15 * 80)) * 300} height="12" rx="3" fill="hsl(150 60% 45%)" />
            <text x="0" y="50" fontSize="11" fill="currentColor">Given if {lb} is typed as kg</text>
            <rect x="0" y="56" width={(calc.given / (15 * 80)) * 300} height="12" rx="3" fill="hsl(0 70% 50%)" />
          </svg>
          <p className="mt-1 text-sm" aria-live="polite">
            {calc.intended.toFixed(0)} mg intended vs {calc.given.toFixed(0)} mg given: {calc.factor.toFixed(2)}× at any weight. Weigh in kilograms and record only kilograms. <Cite ids={['sb-sea39', 'sb-ena-kg']} />
          </p>
        </div>
      )}
    </Frame>
  );
}
