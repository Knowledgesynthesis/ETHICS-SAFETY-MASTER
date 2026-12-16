import { useMemo, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { Slider, Toggle, Verdict } from '@/components/ui/Controls';
import { LOOP_FIXES, LOOP_STEPS, closeProb, loopSummary, simulateResults, type LoopProbs, pct } from '@/lib/clinical/safetyB';
import { Frame, Stat } from '../Frame';
import { Presets } from './shared';

const PRESETS: { label: string; v: LoopProbs }[] = [
  { label: 'Typical inbox', v: { notified: 0.95, ack: 0.9, informed: 0.9, followup: 0.85 } },
  { label: 'Paper and fax', v: { notified: 0.85, ack: 0.85, informed: 0.8, followup: 0.75 } },
  { label: 'Orderer left the practice', v: { notified: 0.6, ack: 0.9, informed: 0.9, followup: 0.85 } },
  { label: '"No news is good news"', v: { notified: 0.95, ack: 0.92, informed: 0.7, followup: 0.85 } },
  { label: 'Near-perfect', v: { notified: 0.99, ack: 0.98, informed: 0.97, followup: 0.95 } },
];
const STEP_HUE = [200, 260, 30, 120];

export function ResultLoop() {
  const [base, setBase] = useState<LoopProbs>(PRESETS[0].v);
  const [pi, setPi] = useState(0);
  const [abn, setAbn] = useState(40);
  const [seed, setSeed] = useState(3);
  const [fixes, setFixes] = useState<Set<string>>(new Set());
  const probs = useMemo(() => {
    const p = { ...base };
    for (const f of LOOP_FIXES) if (fixes.has(f.id)) p[f.step] = Math.max(p[f.step], f.to);
    return p;
  }, [base, fixes]);
  const rows = useMemo(() => simulateResults(seed, 20, abn / 100, probs), [seed, abn, probs]);
  const sum = loopSummary(rows);
  const cp = closeProb(probs);
  const worst = LOOP_STEPS.reduce((a, s) => (sum.by[s.id] > sum.by[a.id] ? s : a), LOOP_STEPS[0]);

  return (
    <Frame id="result-loop" title="Test-result loop" sub="Twenty outpatient results move through four steps. Every dropped step leaves an open loop. Add system fixes and rerun." src={['sb-callen2012', 'sb-casalino2009']}>
      <div className="flex flex-wrap items-center gap-2">
        <Presets items={PRESETS} active={pi} onPick={(v, i) => { setBase(v); setPi(i); }} label="Practice" />
        <Button variant="soft" className="px-3 py-1 text-xs" onClick={() => setSeed(seed + 1)}><Shuffle className="h-3.5 w-3.5" /> New batch</Button>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          {LOOP_STEPS.map((s) => (
            <Slider key={s.id} label={`${s.label}: reliability`} value={Math.round(probs[s.id] * 100)} min={50} max={100} unit="%" accent={`hsl(${STEP_HUE[LOOP_STEPS.indexOf(s)]} 60% 50%)`}
              onChange={(v) => { setBase({ ...base, [s.id]: v / 100 }); setPi(-1); setFixes(new Set([...fixes].filter((f) => LOOP_FIXES.find((x) => x.id === f)!.step !== s.id))); }} hint={s.fail} />
          ))}
          <Slider label="Share of results that are abnormal" value={abn} min={10} max={80} unit="%" onChange={setAbn} />
        </div>
        <div className="space-y-1.5">
          <div className="text-sm font-semibold">System fixes</div>
          {LOOP_FIXES.map((f) => (
            <Toggle key={f.id} label={f.label} on={fixes.has(f.id)} onChange={(on) => { const n = new Set(fixes); if (on) n.add(f.id); else n.delete(f.id); setFixes(n); }} hint={`Raises "${LOOP_STEPS.find((s) => s.id === f.step)!.label}" to at least ${pct(f.to)}`} />
          ))}
        </div>
      </div>

      <svg viewBox="0 0 340 196" className="mt-4 w-full h-auto" role="img" aria-label={`${sum.open} of 20 results have an open loop; ${sum.openAbnormal} of them abnormal`}>
        {rows.map((r, k) => {
          const col = k % 4, row = Math.floor(k / 4);
          const x = 4 + col * 84, y = 4 + row * 38;
          const open = r.brokeAt !== null;
          return (
            <g key={r.id}>
              <rect x={x} y={y} width="80" height="34" rx="6" fill={open ? 'hsl(0 72% 52% / .12)' : 'hsl(150 55% 45% / .1)'} stroke={open ? 'hsl(0 72% 52%)' : 'hsl(150 55% 40% / .5)'} />
              <text x={x + 5} y={y + 13} fontSize="9" fill="currentColor" fontWeight={r.abnormal ? 700 : 400}>{r.test}{r.abnormal ? ' (abn)' : ''}</text>
              {LOOP_STEPS.map((s, j) => {
                const na = s.id === 'followup' && !r.abnormal;
                const passed = r.steps[s.id] && !na;
                const broke = r.brokeAt === s.id;
                return <rect key={s.id} x={x + 5 + j * 18} y={y + 19} width="15" height="9" rx="2" fill={broke ? 'hsl(0 72% 52%)' : na ? 'none' : passed ? `hsl(${STEP_HUE[j]} 60% 50%)` : 'hsl(220 10% 60% / .3)'} stroke={na ? 'hsl(220 10% 60% / .5)' : 'none'} strokeDasharray="2 2" />;
              })}
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
        {LOOP_STEPS.map((s, j) => <span key={s.id} style={{ color: `hsl(${STEP_HUE[j]} 60% 45%)` }}>■ {s.label}</span>)}
        <span className="text-rose-600">■ dropped here</span><span>dashed = not needed (normal)</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Open loops" value={`${sum.open}/20`} tone={sum.open ? 'hsl(0 72% 50%)' : 'hsl(150 55% 38%)'} />
        <Stat label="Abnormal and open" value={`${sum.openAbnormal}/${sum.abnormal}`} />
        <Stat label="Chance an abnormal result closes" value={pct(cp)} />
        <Stat label="Most common break" value={sum.open ? worst.label : '–'} />
      </div>

      <div className="mt-3 space-y-2" aria-live="polite">
        <Verdict tone={sum.openAbnormal === 0 ? 'ok' : sum.openAbnormal <= 1 ? 'warn' : 'stop'} title={sum.openAbnormal ? `${sum.openAbnormal} abnormal result${sum.openAbnormal > 1 ? 's' : ''} fell through` : 'No abnormal result lost in this batch'}>
          Steps multiply: four steps at {pct(probs.notified)}, {pct(probs.ack)}, {pct(probs.informed)} and {pct(probs.followup)} close only {pct(cp)} of abnormal results. Studies found ambulatory lab results not followed up in 6.8%-62% of tests, and patients not informed of 7.1% of abnormal results. Fix the system at the weakest step rather than asking clinicians to try harder.
          <Cite ids={['sb-callen2012', 'sb-casalino2009']} className="ml-1" />
        </Verdict>
        {fixes.size > 0 && (
          <ul className="space-y-1 text-sm">
            {LOOP_FIXES.filter((f) => fixes.has(f.id)).map((f) => <li key={f.id}><b>{f.label}:</b> {f.why} <Cite ids={f.src} /></li>)}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">Step reliabilities here are teaching settings, not measured rates. Under ONC rules, results can post to the patient portal immediately; blanket delays do not qualify for the Preventing Harm Exception, so plan to call about serious results as they post. <Cite ids={['sb-onc-harm']} /></p>
      </div>
    </Frame>
  );
}
