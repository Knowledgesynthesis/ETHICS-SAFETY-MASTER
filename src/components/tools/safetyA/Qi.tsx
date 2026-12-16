import { useMemo, useState } from 'react';
import { Plus, RotateCcw, Undo2 } from 'lucide-react';
import { Frame, Stat } from '../Frame';
import { Segmented, Slider, Verdict } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { Sorter } from '../Kit';
import {
  PDSA_BASELINE, PDSA_SCALES, RUNS_TABLE, analyzeControl, analyzeRun, judgeAct, pdsaResult,
  type PdsaAct, type PdsaChange,
} from '@/lib/clinical/safetyA';
import { Presets } from './shared';

/* ═════════════ Run chart / control chart */
const RC_PRESETS: { label: string; v: { d: number[]; b: number } }[] = [
  { label: 'Improvement after intervention', v: { d: [44, 47, 42, 46, 49, 43, 45, 48, 41, 46, 44, 47, 58, 62, 65, 63, 68, 66, 70, 67, 71, 69], b: 12 } },
  { label: 'Random noise', v: { d: [46, 49, 44, 47, 50, 45, 43, 48, 51, 46, 44, 47, 49, 45, 42, 46, 48, 50, 47, 44], b: 20 } },
  { label: 'One outlier', v: { d: [46, 49, 44, 47, 50, 45, 43, 48, 51, 78, 44, 47, 49, 45, 42, 46, 48, 50, 47, 44], b: 20 } },
  { label: 'Trend', v: { d: [40, 42, 39, 41, 40, 42, 41, 43, 45, 47, 49, 52, 50, 51, 49, 52], b: 8 } },
  { label: 'Alternating (too many runs)', v: { d: [40, 50, 41, 51, 42, 49, 40, 50, 43, 51, 41, 50, 42, 49, 40, 51], b: 16 } },
];

export function RunChart() {
  const [data, setData] = useState<number[]>(RC_PRESETS[0].v.d);
  const [baseN, setBaseN] = useState(12);
  const [view, setView] = useState<'run' | 'control'>('run');
  const [next, setNext] = useState(60);
  const b = Math.min(baseN, data.length);
  const ra = useMemo(() => analyzeRun(data, b), [data, b]);
  const ca = useMemo(() => analyzeControl(data, b), [data, b]);
  const shiftIdx = new Set(ra.shifts.flatMap(([s, e]) => Array.from({ length: e - s + 1 }, (_, k) => s + k)).filter((i) => data[i] !== ra.center));
  const run8Idx = new Set(ca.runOf8.flatMap(([s, e]) => Array.from({ length: e - s + 1 }, (_, k) => s + k)));

  const W = 640, H = 260, L = 36, R = 16, T = 14, B = 30;
  const lo = Math.min(...data, view === 'control' ? ca.lcl : Infinity) - 3;
  const hi = Math.max(...data, view === 'control' ? ca.ucl : -Infinity) + 3;
  const x = (i: number) => L + (data.length > 1 ? (i * (W - L - R)) / (data.length - 1) : (W - L - R) / 2);
  const y = (v: number) => T + ((hi - v) * (H - T - B)) / (hi - lo || 1);
  const ticks = [lo, (lo + hi) / 2, hi].map((t) => Math.round(t));
  const signals: { tone: 'ok' | 'warn' | 'info'; text: string }[] = [];
  if (view === 'run') {
    if (data.length <= 10) signals.push({ tone: 'info', text: `Only ${data.length} points: shift and runs rules need more than 10.` });
    ra.shifts.forEach(([s, e]) => signals.push({ tone: 'warn', text: `Shift: weeks ${s + 1}-${e + 1} sit on one side of the median (≥6 in a row; points on the median skipped).` }));
    ra.trends.forEach(([s, e]) => signals.push({ tone: 'warn', text: `Trend: weeks ${s + 1}-${e + 1} rise or fall continuously (≥5 points; repeats ignored).` }));
    if (ra.limits) signals.push({ tone: ra.runsSignal === 'ok' ? 'ok' : 'warn', text: `Runs: ${ra.runs} runs among ${ra.useful} points not on the median; random range is ${ra.limits[0]}-${ra.limits[1]} (Perla Table 1) → ${ra.runsSignal === 'ok' ? 'within range' : ra.runsSignal === 'too-few' ? 'too few runs (signal)' : 'too many runs (signal: alternating or mixed data)'}.` });
    ra.astronomical.forEach((i) => signals.push({ tone: 'warn', text: `Possible astronomical point at week ${i + 1} (${data[i]}): this rule is a judgment call; ask what happened that week.` }));
  } else {
    if (b < 20) signals.push({ tone: 'info', text: `Limits from ${b} baseline points are provisional (20-25 preferred).` });
    ca.outside.forEach((i) => signals.push({ tone: 'warn', text: `Special cause: week ${i + 1} (${data[i]}) is outside the 3-sigma limits.` }));
    ca.runOf8.forEach(([s, e]) => signals.push({ tone: 'warn', text: `Special cause: weeks ${s + 1}-${e + 1}: 8 or more on one side of the mean.` }));
    if (ca.twoOfThree.length) signals.push({ tone: 'warn', text: `Special cause: 2 of 3 points beyond 2 sigma on the same side ending at week(s) ${ca.twoOfThree.map((i) => i + 1).join(', ')}.` });
  }
  const any = signals.some((s) => s.tone === 'warn');
  if (!any) signals.push({ tone: 'ok', text: view === 'run' ? 'No non-random signal: only common-cause variation. Do not react to single ups and downs.' : 'All points inside the limits with no special-cause pattern: a stable process. Change the system to change the result.' });

  return (
    <Frame id="run-chart" title="Run chart and control chart" sub="Weekly % of children with suspected sepsis given antibiotics within 60 minutes. The engine draws the baseline median and applies the four run-chart rules; switch to an individuals (XmR) control chart for 3-sigma limits." src={['sa-perla2011', 'sa-mohammed2008', 'sa-anhoj2014']}>
      <div className="space-y-3">
        <Presets items={RC_PRESETS} onPick={(p) => { setData(p.d); setBaseN(p.b); }} />
        <Segmented value={view} onChange={setView} options={[{ v: 'run', l: 'Run chart (median)' }, { v: 'control', l: 'Control chart (mean ± 3σ)' }]} />
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${view === 'run' ? 'Run' : 'Control'} chart with ${data.length} weekly points`}>
          <rect x={L} y={T} width={x(b - 1) - L + 4} height={H - T - B} className="fill-muted" opacity={0.6} />
          <text x={L + 4} y={T + 11} fontSize={9} fill="currentColor" opacity={0.7}>baseline ({b} wk)</text>
          {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="currentColor" opacity={0.08} /><text x={L - 4} y={y(t) + 3} textAnchor="end" fontSize={9} fill="currentColor">{t}%</text></g>)}
          {view === 'run' ? (
            <>
              <line x1={L} x2={W - R} y1={y(ra.center)} y2={y(ra.center)} stroke="hsl(var(--primary))" strokeWidth={1.5} strokeDasharray="6 4" />
              <text x={W - R} y={y(ra.center) - 4} textAnchor="end" fontSize={10} fill="hsl(var(--primary))">median {ra.center}</text>
            </>
          ) : (
            <>
              <line x1={L} x2={W - R} y1={y(ca.mean)} y2={y(ca.mean)} stroke="hsl(var(--primary))" strokeWidth={1.5} />
              {[ca.ucl, ca.lcl].map((v, k) => <g key={k}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="hsl(0 70% 50%)" strokeDasharray="5 4" /><text x={W - R} y={y(v) - 3} textAnchor="end" fontSize={9.5} fill="hsl(0 70% 50%)">{k ? 'LCL' : 'UCL'} {v.toFixed(1)}</text></g>)}
              {[ca.mean + 2 * ca.sigma, ca.mean - 2 * ca.sigma].map((v, k) => <line key={k} x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="currentColor" opacity={0.15} strokeDasharray="2 3" />)}
              <text x={W - R} y={y(ca.mean) - 4} textAnchor="end" fontSize={10} fill="hsl(var(--primary))">mean {ca.mean.toFixed(1)}</text>
            </>
          )}
          <polyline fill="none" stroke="currentColor" strokeWidth={1.4} opacity={0.7} points={data.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
          {view === 'run' && ra.trends.map(([s, e]) => <polyline key={s} fill="none" stroke="hsl(275 70% 55%)" strokeWidth={4} opacity={0.55} points={data.slice(s, e + 1).map((v, k) => `${x(s + k)},${y(v)}`).join(' ')} />)}
          {data.map((v, i) => {
            const flagged = view === 'run' ? shiftIdx.has(i) : run8Idx.has(i);
            const red = view === 'run' ? ra.astronomical.includes(i) : ca.outside.includes(i);
            const ring = view === 'control' && ca.twoOfThree.includes(i);
            return (
              <g key={i}>
                <circle cx={x(i)} cy={y(v)} r={red ? 5.5 : 4} fill={red ? 'hsl(0 75% 52%)' : flagged ? 'hsl(38 95% 52%)' : 'hsl(var(--foreground))'} stroke="hsl(var(--card))" strokeWidth={1} />
                {(red || ring) && <circle cx={x(i)} cy={y(v)} r={9} fill="none" stroke={red ? 'hsl(0 75% 52%)' : 'hsl(25 90% 50%)'} strokeWidth={1.5} />}
              </g>
            );
          })}
          {data.map((_, i) => (i % 2 === 0 || data.length < 14) && <text key={i} x={x(i)} y={H - 12} textAnchor="middle" fontSize={8.5} fill="currentColor" opacity={0.7}>{i + 1}</text>)}
          <text x={(W + L) / 2} y={H - 1} textAnchor="middle" fontSize={9.5} fill="currentColor" opacity={0.7}>week</text>
        </svg>
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground" aria-hidden>
          {view === 'run' ? <><span><span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" /> shift</span><span><span className="inline-block h-1.5 w-4 rounded bg-purple-500/60" /> trend</span><span><span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500" /> astronomical candidate</span></>
            : <><span><span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500" /> outside 3σ</span><span><span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" /> 8 on one side</span><span>orange ring: 2 of 3 beyond 2σ</span></>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Slider label="Next week's value" value={next} min={0} max={100} unit="%" onChange={setNext} />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setData((d) => (d.length < 40 ? [...d, next] : d))} disabled={data.length >= 40}><Plus className="h-4 w-4" /> Add week</Button>
              <Button variant="outline" onClick={() => setData((d) => d.slice(0, -1))} disabled={data.length <= 2}><Undo2 className="h-4 w-4" /> Remove last</Button>
            </div>
            <Slider label="Baseline weeks (median / limits computed from these)" value={b} min={2} max={data.length} onChange={setBaseN} />
          </div>
          <div className="grid grid-cols-2 gap-2 self-start">
            {view === 'run' ? <>
              <Stat label="Median (baseline)" value={ra.center} />
              <Stat label="Runs / useful points" value={`${ra.runs} / ${ra.useful}`} />
            </> : <>
              <Stat label="Sigma (MR̄ / 1.128)" value={ca.sigma.toFixed(2)} />
              <Stat label="Limits" value={`${ca.lcl.toFixed(0)}-${ca.ucl.toFixed(0)}`} />
            </>}
          </div>
        </div>
        <ul className="space-y-1.5" aria-live="polite">
          {signals.map((s, k) => <li key={k}><Verdict tone={s.tone} title={s.text} /></li>)}
        </ul>
        {view === 'run' && (
          <div className="overflow-x-auto">
            <div className="text-xs font-semibold">Runs table (Perla 2011): expected range of runs by points not on the median</div>
            <table className="mt-1 text-center text-[11px] tabular-nums">
              <tbody>
                <tr>{Object.keys(RUNS_TABLE).slice(0, 21).map((n) => <th key={n} className={cn('px-1.5 py-0.5', Number(n) === ra.useful && 'rounded bg-primary text-primary-foreground')}>{n}</th>)}</tr>
                <tr>{Object.entries(RUNS_TABLE).slice(0, 21).map(([n, [l, u]]) => <td key={n} className={cn('px-1.5 py-0.5', Number(n) === ra.useful && 'font-bold')}>{l}-{u}</td>)}</tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted-foreground">Run chart rules: shift ≥6, trend ≥5, too few or too many runs, astronomical point (judgment). Control chart signals here: a point beyond 3σ, a run of 8 (some use 7) on one side, 2 of 3 beyond 2σ. Proportions with varying denominators belong on a p-chart; counts per patient-days on a u-chart; this demo uses an XmR chart for simplicity. <Cite ids={['sa-perla2011', 'sa-mohammed2008']} /></p>
      </div>
    </Frame>
  );
}

/* ═════════════ PDSA ramp */
const CHANGES: { id: PdsaChange; label: string; note: string }[] = [
  { id: 'screen', label: 'Nurse sepsis screen at triage triggers a team huddle', note: 'Targets recognition delay.' },
  { id: 'premix', label: 'Pre-mixed ceftriaxone stocked in the ED cabinet', note: 'Targets drug-preparation delay.' },
  { id: 'email', label: 'Email reminding staff that sepsis is time-critical', note: 'Relies on memory (weak).' },
  { id: 'signoff', label: 'Require attending sign-off before the antibiotic order', note: 'Adds a step.' },
];
interface Cycle { changes: PdsaChange[]; scaleIdx: number; prediction: number; observed: number; n: number; act?: PdsaAct; ok?: boolean; msg?: string }

export function PdsaRamp() {
  const [changes, setChanges] = useState<PdsaChange[]>(['screen']);
  const [scaleIdx, setScaleIdx] = useState(0);
  const [prediction, setPrediction] = useState(70);
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const pending = cycles.length > 0 && !cycles[cycles.length - 1].act;
  const lastC = cycles[cycles.length - 1];
  const doTest = () => {
    const r = pdsaResult(changes, scaleIdx, cycles.length);
    setCycles((cs) => [...cs, { changes, scaleIdx, prediction, observed: r.observed, n: r.n }]);
  };
  const act = (a: PdsaAct) => {
    const c = cycles[cycles.length - 1];
    const j = judgeAct(a, c.observed, c.prediction, c.scaleIdx, c.n);
    setCycles((cs) => cs.map((x, i) => (i === cs.length - 1 ? { ...x, act: a, ok: j.ok, msg: j.msg } : x)));
    if (a === 'adopt' && j.ok && scaleIdx < PDSA_SCALES.length - 1) setScaleIdx(c.scaleIdx + 1);
  };
  const W = 560, H = 190, L = 70;
  const cx = (i: number) => L + 20 + i * Math.min(80, (W - L - 40) / Math.max(1, cycles.length));
  const cy = (s: number) => H - 25 - s * 36;
  const balancingFlag = changes.includes('screen');
  return (
    <Frame id="pdsa-ramp" title="PDSA ramp" sub="Aim: raise the share of ED patients with suspected sepsis who get antibiotics within 60 minutes of arrival from 45% to 80% in 6 months. Predict, test small, study the gap, then act." src={['sa-ihi-mfi', 'sa-ihi-testing', 'sa-ihi-measures', 'sa-ihi-qitoolkit']}>
      <div className="space-y-3">
        <div className="grid gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-xl bg-muted/60 p-2"><b>1. What are we trying to accomplish?</b><br />The aim above: specific, numeric, time-bound.</div>
          <div className="rounded-xl bg-muted/60 p-2"><b>2. How will we know a change is an improvement?</b><br />Outcome, process and balancing measures (below).</div>
          <div className="rounded-xl bg-muted/60 p-2"><b>3. What changes can we make?</b><br />Pick change ideas to test.</div>
        </div>
        <fieldset disabled={pending} className="space-y-2 disabled:opacity-60">
          <legend className="text-sm font-semibold">Plan</legend>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {CHANGES.map((c) => {
              const on = changes.includes(c.id);
              return <button key={c.id} type="button" aria-pressed={on} onClick={() => setChanges((xs) => (on ? xs.filter((x) => x !== c.id) : [...xs, c.id]))} className={cn('rounded-xl border px-2.5 py-1.5 text-left text-xs', on ? 'border-primary bg-primary/10' : 'hover:bg-muted')}><b>{c.label}</b><span className="block text-muted-foreground">{c.note}</span></button>;
            })}
          </div>
          <Segmented label="Scale of the test" value={String(scaleIdx)} onChange={(v) => setScaleIdx(Number(v))} options={PDSA_SCALES.map((s, i) => ({ v: String(i), l: s.label }))} />
          <Slider label="Your prediction (% within 60 min)" value={prediction} min={0} max={100} unit="%" onChange={setPrediction} hint="Write the prediction down before the test: Study compares against it." />
          <Button onClick={doTest} disabled={!changes.length}>Do: run the test</Button>
        </fieldset>
        {pending && lastC && (
          <div className="fade-in space-y-2 rounded-xl border p-3" aria-live="polite">
            <div className="text-sm font-semibold">Study: cycle {cycles.length}, {PDSA_SCALES[lastC.scaleIdx].label.toLowerCase()}</div>
            {[{ l: 'Prediction', v: lastC.prediction, c: 'hsl(var(--muted-foreground))' }, { l: 'Observed', v: lastC.observed, c: 'hsl(var(--primary))' }, { l: 'Baseline', v: PDSA_BASELINE, c: 'hsl(0 0% 60% / .5)' }].map((r) => (
              <div key={r.l} className="flex items-center gap-2 text-sm"><span className="w-20 shrink-0">{r.l}</span><span className="relative h-3.5 min-w-0 flex-1 rounded bg-muted"><span className="absolute inset-y-0 left-0 rounded" style={{ width: `${r.v}%`, background: r.c }} /></span><span className="w-10 text-right tabular-nums">{r.v}%</span></div>
            ))}
            <p className="text-xs text-muted-foreground">n = {lastC.n}. {lastC.n <= 5 ? 'Tiny samples swing wildly; the point is to learn whether the change works mechanically.' : 'Larger tests give steadier estimates.'}</p>
            <div className="text-sm font-semibold">Act</div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => act('adapt')}>Adapt (modify, retest)</Button>
              <Button variant="outline" onClick={() => act('adopt')}>Adopt (scale up / implement)</Button>
              <Button variant="outline" onClick={() => act('abandon')}>Abandon</Button>
            </div>
          </div>
        )}
        {lastC?.msg && <Verdict tone={lastC.ok ? 'ok' : 'warn'} title={lastC.ok ? 'Sound decision' : 'Reconsider'}>{lastC.msg}</Verdict>}
        {cycles.length > 0 && (
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`PDSA ramp with ${cycles.length} cycles`}>
            {PDSA_SCALES.map((s, k) => <g key={s.id}><line x1={L} x2={W - 10} y1={cy(k)} y2={cy(k)} stroke="currentColor" opacity={0.08} /><text x={L - 6} y={cy(k) + 3} textAnchor="end" fontSize={9} fill="currentColor">{s.label.split(' (')[0]}</text></g>)}
            <polyline fill="none" stroke="hsl(var(--primary))" strokeWidth={2} points={cycles.map((c, i) => `${cx(i)},${cy(c.scaleIdx)}`).join(' ')} />
            {cycles.map((c, i) => (
              <g key={i}>
                <circle cx={cx(i)} cy={cy(c.scaleIdx)} r={14} fill={c.observed >= PDSA_BASELINE + 10 ? 'hsl(150 60% 45%)' : c.observed < PDSA_BASELINE - 5 ? 'hsl(0 70% 55%)' : 'hsl(40 85% 55%)'} />
                <text x={cx(i)} y={cy(c.scaleIdx) + 3.5} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="white">{c.observed}%</text>
                <text x={cx(i)} y={cy(c.scaleIdx) - 18} textAnchor="middle" fontSize={8.5} fill="currentColor">{c.act ?? '…'}</text>
              </g>
            ))}
          </svg>
        )}
        <div className="grid gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-xl border p-2"><b className="text-emerald-700 dark:text-emerald-300">Outcome</b><br />% of suspected-sepsis patients with antibiotics ≤60 min; later, sepsis mortality and PICU transfers.</div>
          <div className="rounded-xl border p-2"><b className="text-sky-700 dark:text-sky-300">Process</b><br />% screened at triage; % of huddles within 10 min; time from order to administration.</div>
          <div className={cn('rounded-xl border p-2', balancingFlag && 'ring-2 ring-amber-400')}><b className="text-amber-700 dark:text-amber-300">Balancing</b><br />Antibiotics given to children who turn out not to be septic; ED length of stay; triage time per patient.{balancingFlag && ' Watch these: a broad screen raises false alarms.'}</div>
        </div>
        <div className="flex gap-2"><Button variant="ghost" onClick={() => { setCycles([]); setScaleIdx(0); }}><RotateCcw className="h-4 w-4" /> Reset ramp</Button></div>
        <p className="text-xs text-muted-foreground">Results are simulated from fixed effect sizes plus sampling noise. IHI advice: start with the next few patients, not 200; link cycles so each test shapes the next; scale only when results hold. <Cite ids={['sa-ihi-testing']} /></p>
      </div>
    </Frame>
  );
}

/* ═════════════ Measure sorter */
export function MeasureSorter() {
  return (
    <Sorter
      id="measure-sorter"
      title="Measure sorter: Donabedian and IHI"
      sub="Structure (the setting), process (what is done), outcome (what happens to the patient), balancing (what might get worse elsewhere)."
      src={['sa-donabedian1988', 'sa-ihi-measures']}
      buckets={[
        { id: 'structure', label: 'Structure', hue: 260, hint: 'Staff, equipment, policies' },
        { id: 'process', label: 'Process', hue: 200, hint: 'Care delivered as planned?' },
        { id: 'outcome', label: 'Outcome', hue: 150, hint: 'Effect on health / experience' },
        { id: 'balancing', label: 'Balancing', hue: 35, hint: 'Unintended effects' },
      ]}
      items={[
        { text: 'Number of PICU nurses per staffed bed', bucket: 'structure', why: 'Staffing is an attribute of the setting.' },
        { text: '% of febrile infants with a blood culture drawn before the first antibiotic dose', bucket: 'process', why: 'Measures whether a care step happened.' },
        { text: 'CLABSI per 1,000 central-line days', bucket: 'outcome', why: 'An infection is a health result for the patient.' },
        { text: 'Readmissions within 30 days, tracked while a project shortens length of stay', bucket: 'balancing', why: 'A shorter stay could push problems into readmissions: the classic balancing measure.' },
        { text: 'The hospital has an EHR sepsis alert and a written pediatric sepsis protocol', bucket: 'structure', why: 'Having a tool or policy is structure; using it is process.' },
        { text: 'Median minutes from ED arrival to first antibiotic', bucket: 'process', why: 'Timeliness of a care step is a process measure, even though it is a number.' },
        { text: '30-day asthma readmission rate (the project\'s main goal)', bucket: 'outcome', why: 'When readmission is the aim, it is the outcome measure.' },
        { text: 'Antibiotic courses started in children later judged not septic, after a sepsis screening push', bucket: 'balancing', why: 'A broader screen can drive overtreatment elsewhere.' },
        { text: '% of central-line days with a documented daily line-necessity review', bucket: 'process', why: 'Whether a bundle element was done is a process measure.' },
        { text: 'Smart pumps with drug libraries installed on every unit', bucket: 'structure', why: 'Equipment in place is structure.' },
        { text: 'Parent-reported experience scores after discharge', bucket: 'outcome', why: 'Patient and family experience counts as an outcome (the voice of the patient).' },
        { text: 'ED length of stay after adding a triage screening step', bucket: 'balancing', why: 'A new triage step may slow flow: watch it as a balancing measure.' },
      ]}
    />
  );
}
