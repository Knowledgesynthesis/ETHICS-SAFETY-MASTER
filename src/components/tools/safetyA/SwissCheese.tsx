import { useEffect, useMemo, useState } from 'react';
import { Play, Shuffle } from 'lucide-react';
import { Frame, Stat } from '../Frame';
import { Segmented, Toggle, Verdict } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { SWISS_FACTORS, swissExpected, swissHoles, swissMonteCarlo, type SwissFactor, type SwissFix } from '@/lib/clinical/safetyA';
import { Pill, Presets } from './shared';

const N = 1000;
const SHOWN = 60;
const PRESETS: { label: string; v: { f: SwissFactor[]; fix: SwissFix } }[] = [
  { label: 'Ordinary day', v: { f: [], fix: 'none' } },
  { label: 'Night shift, short-staffed', v: { f: ['fatigue', 'understaffing'], fix: 'none' } },
  { label: 'Everything wrong', v: { f: ['fatigue', 'lookAlike', 'alertFatigue', 'understaffing'], fix: 'none' } },
  { label: '... then "retrain staff"', v: { f: ['fatigue', 'lookAlike', 'alertFatigue', 'understaffing'], fix: 'retrain' } },
  { label: '... then a forcing function', v: { f: ['fatigue', 'lookAlike', 'alertFatigue', 'understaffing'], fix: 'forcing' } },
];

function useReducedMotion() {
  const [r] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  return r;
}

export function SwissCheese() {
  const [factors, setFactors] = useState<SwissFactor[]>(['fatigue', 'understaffing']);
  const [fix, setFix] = useState<SwissFix>('none');
  const [seed, setSeed] = useState(42);
  const [ranKey, setRanKey] = useState<string | null>(null);
  const [shown, setShown] = useState(0);
  const reduced = useReducedMotion();

  const holes = useMemo(() => swissHoles(factors, fix), [factors, fix]);
  const key = `${[...factors].sort().join(',')}|${fix}|${seed}`;
  const run = useMemo(() => swissMonteCarlo(holes, N, seed), [holes, seed]);
  const ran = ranKey === key;
  const expected = swissExpected(holes) * N;
  const compare = (['none', 'retrain', 'forcing'] as SwissFix[]).map((f) => ({ f, v: swissExpected(swissHoles(factors, f)) * N }));
  const maxCompare = Math.max(...compare.map((c) => c.v), 1);

  useEffect(() => {
    if (!ran) return;
    if (reduced) { setShown(SHOWN); return; }
    setShown(0);
    const id = window.setInterval(() => setShown((s) => { if (s >= SHOWN) { window.clearInterval(id); return s; } return s + 2; }), 35);
    return () => window.clearInterval(id);
  }, [ran, key, reduced]);

  const toggle = (f: SwissFactor) => { setFactors((xs) => (xs.includes(f) ? xs.filter((x) => x !== f) : [...xs, f])); };

  // geometry
  const W = 680, H = 300, x0 = 110, x1 = 560;
  const step = (x1 - x0) / Math.max(1, holes.length - 1);
  const sx = (i: number) => x0 + i * step;
  const lineY = (i: number) => 78 + ((i * 53) % 150);

  return (
    <Frame id="swiss-cheese" title="Swiss cheese simulator" sub="Reason's model, live: every defense has holes; harm happens when the holes line up. Toggle conditions, then fire 1,000 hazards (a 10-fold dose order) at the slices." src={['sa-reason2000', 'sa-psnet-systems', 'sa-ihi-action']}>
      <div className="space-y-3">
        <Presets items={PRESETS} onPick={(p) => { setFactors(p.f); setFix(p.fix); }} />
        <div className="grid gap-2 sm:grid-cols-2">
          {SWISS_FACTORS.map((f) => (
            <Toggle key={f.id} on={factors.includes(f.id)} onChange={() => toggle(f.id)} label={f.label} hint={`${f.kind === 'latent' ? 'Latent condition (blunt end)' : 'Active-failure driver (sharp end)'}: ${f.why}`} />
          ))}
        </div>
        <Segmented label="Corrective action after the last event" value={fix} onChange={setFix} options={[{ v: 'none', l: 'None' }, { v: 'retrain', l: 'Retrain staff (weaker)' }, { v: 'forcing', l: 'Add forcing function (stronger)' }]} />

        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Swiss cheese diagram with ${holes.length} defensive slices. ${ran ? `${run.reached} of ${N} hazards reached the patient.` : 'Not yet run.'}`}>
          <defs>
            <marker id="sa-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="hsl(0 75% 52%)" /></marker>
          </defs>
          {/* hazard source */}
          <g transform="translate(36 150)">
            <path d="M0,-18 L18,14 L-18,14 Z" fill="hsl(38 95% 55%)" stroke="hsl(30 80% 35%)" strokeWidth={1.5} />
            <text y={10} textAnchor="middle" fontSize={16} fontWeight={700} fill="hsl(30 80% 20%)">!</text>
            <text y={34} textAnchor="middle" fontSize={10} fill="currentColor">Hazard</text>
          </g>
          {/* trajectories */}
          {ran && run.paths.slice(0, shown).map((stop, i) => {
            const reached = stop === holes.length;
            const y = lineY(i);
            const xEnd = reached ? 612 : sx(stop);
            return <line key={i} x1={56} y1={150} x2={xEnd} y2={y} stroke={reached ? 'hsl(0 75% 52%)' : 'hsl(var(--muted-foreground))'} strokeOpacity={reached ? 0.95 : 0.25} strokeWidth={reached ? 2.2 : 1} markerEnd={reached ? 'url(#sa-arrow)' : undefined} />;
          })}
          {/* slices */}
          {holes.map((h, i) => {
            const x = sx(i);
            const forcing = h.layer.id === 'hard';
            const r = Math.sqrt(h.p);
            return (
              <g key={h.layer.id}>
                <path d={`M${x - 12},${70} L${x + 12},${52} L${x + 12},${238} L${x - 12},${256} Z`} fill={forcing ? 'hsl(200 70% 55%)' : 'hsl(46 92% 62%)'} fillOpacity={0.9} stroke={forcing ? 'hsl(205 70% 35%)' : 'hsl(38 70% 38%)'} strokeWidth={1.5} />
                {[92, 150, 206].map((cy, k) => (
                  <ellipse key={k} cx={x} cy={cy + ((i * 13 + k * 7) % 20) - 10} rx={2 + 8 * r} ry={4 + 20 * r} fill="hsl(var(--card))" stroke={forcing ? 'hsl(205 70% 35%)' : 'hsl(38 70% 38%)'} strokeWidth={0.8} />
                ))}
                <text x={x} y={274} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="currentColor">{h.layer.short}</text>
                <text x={x} y={288} textAnchor="middle" fontSize={10} fill="currentColor" opacity={0.7}>hole {Math.round(h.p * 100)}%</text>
                {ran && <text x={x} y={44} textAnchor="middle" fontSize={10} fill="currentColor" opacity={0.8}>stopped {run.blockedAt[i]}</text>}
              </g>
            );
          })}
          {/* patient */}
          <g transform="translate(636 150)">
            <circle cy={-22} r={9} fill="hsl(var(--foreground))" opacity={0.85} />
            <path d="M-13,14 Q0,-14 13,14 Z" fill="hsl(var(--foreground))" opacity={0.85} />
            <text y={34} textAnchor="middle" fontSize={10} fill="currentColor">Patient</text>
            {ran && <text y={50} textAnchor="middle" fontSize={12} fontWeight={700} fill="hsl(0 75% 52%)">{run.reached}</text>}
          </g>
        </svg>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setRanKey(key)}><Play className="h-4 w-4" /> Run {N.toLocaleString()} hazards</Button>
          <Button variant="outline" onClick={() => { setSeed((s) => (s * 7 + 13) % 9973); }}><Shuffle className="h-4 w-4" /> New seed</Button>
          <span className="text-xs text-muted-foreground">Seed {seed}: the same seed always gives the same run. First {SHOWN} trajectories drawn.</span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-live="polite">
          <Stat label="Reached patient (simulated)" value={ran ? `${run.reached} / ${N}` : '—'} tone={ran && run.reached > 20 ? 'hsl(0 70% 50%)' : undefined} />
          <Stat label="Expected (product of holes)" value={expected.toFixed(1)} />
          <Stat label="Slices" value={holes.length} />
          <Stat label="Biggest hole" value={holes.reduce((a, h) => (h.p > a.p ? h : a)).layer.short} />
        </div>

        <div className="rounded-xl bg-muted/50 p-3">
          <div className="mb-2 text-sm font-semibold">Same conditions, three responses: expected harms per 1,000 hazards</div>
          <div className="space-y-1.5">
            {compare.map((c) => (
              <div key={c.f} className="flex items-center gap-2 text-sm">
                <span className={cn('w-40 shrink-0', c.f === fix && 'font-semibold')}>{c.f === 'none' ? 'No action' : c.f === 'retrain' ? 'Retrain staff' : 'Forcing function'}</span>
                <span className="relative h-4 min-w-0 flex-1 rounded bg-background">
                  <span className="absolute inset-y-0 left-0 rounded" style={{ width: `${Math.max(1, (c.v / maxCompare) * 100)}%`, background: c.f === 'forcing' ? 'hsl(150 60% 42%)' : c.f === 'retrain' ? 'hsl(40 85% 52%)' : 'hsl(0 70% 55%)' }} />
                </span>
                <span className="w-12 shrink-0 text-right tabular-nums">{c.v.toFixed(1)}</span>
              </div>
            ))}
          </div>
        </div>

        {fix === 'forcing' ? (
          <Verdict tone="ok" title="Design beats vigilance">
            The hard stop adds a slice whose hole (5%) does not widen with fatigue, staffing or alert overload, so harm falls about 20-fold under any conditions. Forcing functions sit in the RCA2 <b>stronger</b> tier. <Cite ids={['sa-ihi-action', 'sa-psnet-glossary']} />
          </Verdict>
        ) : fix === 'retrain' ? (
          <Verdict tone="warn" title="Training only shaves the human holes">
            Retraining here shrinks each human slice by 10%; the latent conditions that widened the holes are untouched, and the effect fades. Training, memos and double checks sit in the RCA2 <b>weaker</b> tier. <Cite ids={['sa-ihi-action', 'sa-rca2']} />
          </Verdict>
        ) : (
          <Verdict tone="info" title="Active failures vs latent conditions">
            {factors.length === 0
              ? 'With no extra conditions the slices still have holes: no defense is perfect.'
              : <>On: {factors.map((f) => { const d = SWISS_FACTORS.find((x) => x.id === f)!; return <Pill key={f} hue={d.kind === 'latent' ? 280 : 20} className="mr-1">{d.kind}: {d.label.split(' (')[0]}</Pill>; })}. Latent conditions are &quot;resident pathogens&quot; set by design, staffing and management; they lie dormant until an active failure at the sharp end lines the holes up.</>}
            {' '}<Cite ids={['sa-reason2000']} />
          </Verdict>
        )}
        <p className="text-xs text-muted-foreground">Hole sizes are illustrative teaching values, not measured error rates; slices are treated as independent, which real defenses often are not (one understaffed shift weakens several at once).</p>
      </div>
    </Frame>
  );
}
