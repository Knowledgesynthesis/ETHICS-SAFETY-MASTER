import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Verdict } from '@/components/ui/Controls';
import { cn } from '@/lib/utils';
import { BIAS_INFO, VIGNETTES, type Bias } from '@/lib/clinical/safetyB';
import { Frame, Stat } from '../Frame';
import { Presets } from './shared';

const SETS = [
  { label: 'All 8 cases', v: ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8'] },
  { label: 'Emergency department', v: ['v1', 'v5', 'v7', 'v2'] },
  { label: 'Inpatient and clinic', v: ['v4', 'v6', 'v3', 'v8'] },
  { label: 'Stopping too early', v: ['v2', 'v4', 'v7', 'v1'] },
];
type Rec = { bias: Bias; biasOk: boolean; moveOk: boolean };
const rot = <T,>(a: T[], k: number) => a.map((_, j) => a[(j + k) % a.length]);

export function BiasSpotter() {
  const [si, setSi] = useState(0);
  const [i, setI] = useState(0);
  const [b, setB] = useState<Bias | null>(null);
  const [m, setM] = useState<number | null>(null);
  const [log, setLog] = useState<Rec[]>([]);
  const list = SETS[si].v.map((id) => VIGNETTES.find((v) => v.id === id)!);
  const v = list[i];
  const done = i >= list.length;
  const n = v ? Number(v.id.slice(1)) : 0;
  const opts = v ? rot(v.options, n % v.options.length) : [];
  const moves = v ? rot(v.moves, (n + 1) % v.moves.length) : [];
  const reset = (k = si) => { setSi(k); setI(0); setB(null); setM(null); setLog([]); };
  const next = () => {
    setLog([...log, { bias: v.bias, biasOk: b === v.bias, moveOk: moves[m!].good }]);
    setI(i + 1); setB(null); setM(null);
  };
  const biasRight = log.filter((r) => r.biasOk).length;
  const moveRight = log.filter((r) => r.moveOk).length;

  return (
    <Frame id="bias-spotter" title="Bias spotter" sub="Name the cognitive bias in each case, then choose the move that counters it." src={['sb-croskerry2003', 'sb-graber2005', 'sb-saposnik2016']}>
      <Presets items={SETS} active={si} onPick={(_, k) => reset(k)} label="Case set" />

      <svg viewBox="0 0 320 34" className="mt-3 w-full h-auto" role="img" aria-label={`Case ${Math.min(i + 1, list.length)} of ${list.length}`}>
        {list.map((_, k) => {
          const r = log[k];
          const x = 10 + k * (300 / list.length);
          const w = 300 / list.length - 6;
          return (
            <g key={k}>
              <rect x={x} y="4" width={w / 2 - 1} height="16" rx="3" fill={!r ? 'hsl(220 10% 60% / .35)' : r.biasOk ? 'hsl(150 60% 42%)' : 'hsl(0 72% 52%)'} />
              <rect x={x + w / 2 + 1} y="4" width={w / 2 - 1} height="16" rx="3" fill={!r ? 'hsl(220 10% 60% / .35)' : r.moveOk ? 'hsl(150 60% 42%)' : 'hsl(0 72% 52%)'} />
              {k === i && !done && <rect x={x - 2} y="2" width={w + 4} height="20" rx="4" fill="none" stroke="hsl(var(--foreground))" strokeWidth="1.2" />}
            </g>
          );
        })}
        <text x="10" y="32" fontSize="8" fill="currentColor">left half: bias named · right half: debiasing move</text>
      </svg>

      {!done ? (
        <div className="mt-3">
          <div className="text-xs text-muted-foreground">Case {i + 1} of {list.length}</div>
          <p className="mt-1 rounded-xl border-l-4 border-primary bg-primary/5 px-3 py-2 text-sm">{v.text}</p>
          <div className="mt-3 text-sm font-semibold">1. Which bias?</div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {opts.map((o) => (
              <button key={o} type="button" disabled={!!b} onClick={() => setB(o)} className={cn('rounded-xl border p-2 text-left text-sm transition', !b && 'hover:border-primary', b && o === v.bias && 'border-emerald-500 bg-emerald-500/10', b === o && o !== v.bias && 'border-rose-500 bg-rose-500/10')}>
                {BIAS_INFO[o].name}
              </button>
            ))}
          </div>
          {b && (
            <div className="fade-in mt-2 rounded-xl bg-muted/60 p-2.5 text-sm" aria-live="polite">
              <b>{b === v.bias ? 'Right: ' : `It is ${BIAS_INFO[v.bias].name.toLowerCase()}: `}</b>{BIAS_INFO[v.bias].def}
              {b !== v.bias && <span className="block text-muted-foreground">{BIAS_INFO[b].name}: {BIAS_INFO[b].def}</span>}
            </div>
          )}
          {b && (
            <>
              <div className="mt-3 text-sm font-semibold">2. Best debiasing move?</div>
              <div className="mt-1 grid gap-2">
                {moves.map((mv, k) => (
                  <button key={k} type="button" disabled={m !== null} onClick={() => setM(k)} className={cn('rounded-xl border p-2 text-left text-sm transition', m === null && 'hover:border-primary', m !== null && mv.good && 'border-emerald-500 bg-emerald-500/10', m === k && !mv.good && 'border-rose-500 bg-rose-500/10')}>
                    {mv.text}
                    {m !== null && (m === k || mv.good) && <span className="mt-1 block text-xs text-muted-foreground">{mv.why}</span>}
                  </button>
                ))}
              </div>
            </>
          )}
          {m !== null && (
            <div className="mt-3 flex items-center justify-between gap-2">
              <Cite ids={v.src} />
              <Button onClick={next}>{i + 1 === list.length ? 'See results' : 'Next case'}</Button>
            </div>
          )}
        </div>
      ) : (
        <div className="fade-in mt-3 space-y-3" aria-live="polite">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Biases named" value={`${biasRight}/${log.length}`} />
            <Stat label="Debiasing moves" value={`${moveRight}/${log.length}`} />
          </div>
          <Verdict tone={moveRight === log.length ? 'ok' : 'warn'} title="The move matters more than the name">
            Every good move here is a form of metacognition: stop, ask what else it could be, what does not fit, and what must not be missed. Premature closure was the most common cognitive cause in Graber 2005, and system factors were present in 65% of cases, so pair these habits with system fixes. Checklists for diagnosis are promising but not yet proven. <Cite ids={['sb-croskerry2003', 'sb-graber2005', 'sb-ely2011']} />
          </Verdict>
          {log.some((r) => !r.biasOk) && (
            <ul className="text-sm">
              {log.filter((r) => !r.biasOk).map((r, k) => <li key={k}><b>{BIAS_INFO[r.bias].name}:</b> {BIAS_INFO[r.bias].def}</li>)}
            </ul>
          )}
          <Button variant="outline" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Again</Button>
        </div>
      )}
    </Frame>
  );
}
