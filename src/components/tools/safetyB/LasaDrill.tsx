import { useMemo, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Toggle, Verdict } from '@/components/ui/Controls';
import { cn } from '@/lib/utils';
import { LASA_PAIRS, buildLasaTrials, lasaStats, pct } from '@/lib/clinical/safetyB';
import { Frame, Stat } from '../Frame';
import { Presets } from './shared';

const N = 10;
type Res = { correct: boolean; ms: number; twin: boolean; tall: boolean };

function Name({ s, tall }: { s: string; tall: boolean }) {
  if (!tall) return <>{s.toLowerCase()}</>;
  const parts = s.split(/([A-Z]+)/).filter(Boolean);
  return <>{parts.map((p, i) => (/^[A-Z]+$/.test(p) ? <b key={i} className="tracking-wide">{p}</b> : <span key={i}>{p}</span>))}</>;
}

export function LasaDrill() {
  const [seed, setSeed] = useState(11);
  const [tall, setTall] = useState(true);
  const [k, setK] = useState(-1);
  const [pick, setPick] = useState<number | null>(null);
  const [res, setRes] = useState<Res[]>([]);
  const t0 = useRef(0);
  const trials = useMemo(() => buildLasaTrials(seed, N), [seed]);
  const tr = k >= 0 && k < N ? trials[k] : null;

  const start = () => { setK(0); setPick(null); t0.current = performance.now(); };
  const choose = (i: number) => {
    if (!tr || pick !== null) return;
    const ms = performance.now() - t0.current;
    const twinName = LASA_PAIRS[tr.pair].tall.find((x) => x !== tr.target);
    setPick(i);
    setRes((r) => [...r, { correct: i === tr.answer, ms, twin: tr.options[i] === twinName, tall }]);
  };
  const next = () => { setPick(null); setK(k + 1); t0.current = performance.now(); };
  const reset = (s: number) => { setSeed(s); setK(-1); setPick(null); };

  const on = lasaStats(res.filter((r) => r.tall));
  const off = lasaStats(res.filter((r) => !r.tall));
  const recent = res.slice(-20);
  const maxMs = Math.max(4000, ...recent.map((r) => r.ms));

  return (
    <Frame id="lasa-drill" title="Look-alike, sound-alike drill" sub="Read the order, then tap the matching bin as fast as you can. Run it with and without Tall Man letters." src={['sb-fda-tallman']}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Presets items={[{ label: 'Set A', v: 11 }, { label: 'Set B', v: 29 }, { label: 'Set C', v: 47 }, { label: 'Set D', v: 83 }]} active={[11, 29, 47, 83].indexOf(seed)} onPick={(v) => reset(v)} label="Drill set" />
        <Toggle label="Tall Man lettering" hint="Capitalize the letters that differ" on={tall} onChange={(v) => { setTall(v); setK(-1); setPick(null); }} />
      </div>

      {!tr ? (
        <div className="mt-4 flex flex-col items-center gap-2 py-4 text-center">
          <p className="text-sm text-muted-foreground">{k >= N ? `Round done (${tall ? 'Tall Man on' : 'Tall Man off'}). Switch the toggle and run the same set to compare.` : `${N} orders. Tall Man is ${tall ? 'on' : 'off'}.`}</p>
          <Button onClick={start}><Play className="h-4 w-4" /> {k >= N ? 'Run again' : 'Start'}</Button>
        </div>
      ) : (
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>Order {k + 1} of {N}</span><span>{tall ? 'Tall Man on' : 'Tall Man off'}</span></div>
          <div className="rounded-xl border-2 border-dashed p-3 text-center text-lg">Give: <span className="font-mono"><Name s={tr.target} tall={tall} /></span></div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {tr.options.map((o, i) => (
              <button key={o + i} type="button" onClick={() => choose(i)} disabled={pick !== null}
                className={cn('rounded-xl border-2 p-3 font-mono text-sm transition sm:text-base', pick === null && 'hover:border-primary', pick !== null && i === tr.answer && 'border-emerald-500 bg-emerald-500/10', pick === i && i !== tr.answer && 'border-rose-500 bg-rose-500/10')}>
                <Name s={o} tall={tall} />
              </button>
            ))}
          </div>
          {pick !== null && (
            <div className="fade-in mt-3 rounded-xl bg-muted/60 p-3 text-sm" aria-live="polite">
              <b>{pick === tr.answer ? 'Right.' : res[res.length - 1]?.twin ? 'You picked the look-alike twin.' : 'Wrong bin.'}</b>{' '}
              {LASA_PAIRS[tr.pair].tall[0]} is a{/^[aeiou]/i.test(LASA_PAIRS[tr.pair].use[0]) ? 'n' : ''} {LASA_PAIRS[tr.pair].use[0]}; {LASA_PAIRS[tr.pair].tall[1]} is a{/^[aeiou]/i.test(LASA_PAIRS[tr.pair].use[1]) ? 'n' : ''} {LASA_PAIRS[tr.pair].use[1]}. Putting the indication on the order is a second check.
              <div className="mt-2 flex justify-end"><Button onClick={next}>{k + 1 === N ? 'Finish' : 'Next'}</Button></div>
            </div>
          )}
        </div>
      )}

      {res.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Accuracy, Tall Man on" value={on.n ? pct(on.acc) : '–'} />
            <Stat label="Mean time, on" value={on.n ? `${(on.meanMs / 1000).toFixed(1)} s` : '–'} />
            <Stat label="Accuracy, Tall Man off" value={off.n ? pct(off.acc) : '–'} />
            <Stat label="Mean time, off" value={off.n ? `${(off.meanMs / 1000).toFixed(1)} s` : '–'} />
          </div>
          <svg viewBox="0 0 320 110" className="w-full h-auto" role="img" aria-label="Response time for each of your recent trials">
            <line x1="30" y1="95" x2="315" y2="95" stroke="hsl(var(--foreground))" strokeOpacity=".3" />
            <text x="0" y="12" fontSize="9" fill="currentColor">{(maxMs / 1000).toFixed(1)} s</text>
            <text x="0" y="98" fontSize="9" fill="currentColor">0</text>
            {recent.map((r, i) => {
              const x = 38 + i * 14;
              const y = 95 - (r.ms / maxMs) * 85;
              return (
                <g key={i}>
                  <line x1={x} y1="95" x2={x} y2={y} stroke={r.tall ? 'hsl(95 60% 45%)' : 'hsl(220 60% 55%)'} strokeWidth="6" strokeLinecap="round" />
                  {!r.correct && <circle cx={x} cy={y - 7} r="3" fill="hsl(0 75% 50%)" />}
                </g>
              );
            })}
            <text x="200" y="12" fontSize="9" fill="hsl(95 60% 40%)">■ Tall Man on</text>
            <text x="260" y="12" fontSize="9" fill="hsl(220 60% 50%)">■ off</text>
            <text x="200" y="24" fontSize="9" fill="hsl(0 75% 50%)">● wrong pick</text>
          </svg>
          <Verdict tone="info" title={`${on.twins + off.twins} look-alike twin pick${on.twins + off.twins === 1 ? '' : 's'} so far`}>
            Tall Man letters highlight the part of the name that differs. They work best with separated storage, the indication on the order and bar-code scanning; a drill score is not evidence of real-world effect. <Cite ids={['sb-fda-tallman', 'sb-poon2010']} />
          </Verdict>
          <Button variant="ghost" className="text-xs" onClick={() => setRes([])}><RotateCcw className="h-3 w-3" /> Clear results</Button>
        </div>
      )}
    </Frame>
  );
}
