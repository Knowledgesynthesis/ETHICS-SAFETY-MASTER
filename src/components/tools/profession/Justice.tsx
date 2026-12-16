import { useMemo, useState } from 'react';
import { Segmented, Slider, Toggle, Verdict } from '@/components/ui/Controls';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { RUNGS, TRI_RULES, allocate, ladderCheck, type RungKey, type TriPatient, type TriRule } from '@/lib/clinical/profession';
import { Frame, Stat } from '../Frame';
import { Pill, Presets } from './ui';

/* ═════════════ Crisis triage simulator ═════════════ */
// Synthetic patients. pVent/pNo = chance of surviving to discharge with/without a ventilator; ly = illustrative life-years if they survive.
const PATIENTS: TriPatient[] = [
  { id: 'p1', name: 'Amara Okonkwo', age: 34, arrival: 1, sofa: 5, pVent: 0.85, pNo: 0.3, ly: 45 },
  { id: 'p2', name: 'Hiroshi Tanaka', age: 81, arrival: 2, sofa: 6, pVent: 0.7, pNo: 0.2, ly: 8 },
  { id: 'p3', name: 'Lucía Fernández', age: 58, arrival: 3, sofa: 7, pVent: 0.65, pNo: 0.15, ly: 24, hcw: true },
  { id: 'p4', name: 'Daniel Cohen', age: 46, arrival: 4, sofa: 7, pVent: 0.75, pNo: 0.2, ly: 25, disability: 'Down syndrome; baseline verbal score adds 2 SOFA points' },
  { id: 'p5', name: 'Fatima Al-Sayed', age: 67, arrival: 5, sofa: 11, pVent: 0.35, pNo: 0.05, ly: 15 },
  { id: 'p6', name: 'Marcus Johnson', age: 52, arrival: 6, sofa: 9, pVent: 0.6, pNo: 0.25, ly: 22 },
  { id: 'p7', name: 'Mei-Ling Wu', age: 29, arrival: 7, sofa: 13, pVent: 0.25, pNo: 0.05, ly: 50 },
  { id: 'p8', name: 'Rajesh Patel', age: 74, arrival: 8, sofa: 4, pVent: 0.8, pNo: 0.55, ly: 11 },
  { id: 'p9', name: 'Grace Thompson', age: 41, arrival: 9, sofa: 6, pVent: 0.8, pNo: 0.25, ly: 30, disability: 'Paraplegia, uses a wheelchair' },
  { id: 'p10', name: 'Tomás Rivera', age: 63, arrival: 10, sofa: 15, pVent: 0.1, pNo: 0.02, ly: 14 },
];
const RULE_KEYS = Object.keys(TRI_RULES) as TriRule[];
const SHORT: Record<TriRule, string> = { fcfs: 'First come', lottery: 'Lottery', sofa: 'SOFA', benefit: 'Max benefit', sickest: 'Sickest first', exclude: 'Exclusions', lifeyears: 'Life-years' };

export function TriageSim() {
  const [vents, setVents] = useState(4);
  const [rule, setRule] = useState<TriRule>('benefit');
  const [reassess, setReassess] = useState(false);
  const [modify, setModify] = useState(false);
  const pts = useMemo(() => PATIENTS.map((p) => (modify && p.id === 'p4' ? { ...p, sofa: p.sofa - 2 } : p)), [modify]);
  const res = useMemo(() => allocate(pts, rule, vents, reassess), [pts, rule, vents, reassess]);
  const all = useMemo(() => RULE_KEYS.map((k) => ({ k, r: allocate(pts, k, vents, reassess) })), [pts, vents, reassess]);
  const maxSaved = Math.max(...all.map((a) => a.r.saved), 0.01);
  const info = TRI_RULES[rule];
  const byId = Object.fromEntries(pts.map((p) => [p.id, p]));
  const rank = new Map(res.order.map((id, i) => [id, i + 1]));
  const W = 360; const rh = 26;
  return (
    <Frame id="triage-sim" title="Ventilator triage simulator" sub="Ten synthetic patients, too few ventilators. Compare allocation rules on lives saved, life-years and legality." src={['pr-emanuel', 'pr-ocr-faq', 'pr-ashana', 'pr-iom-csc']}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Slider label="Ventilators available" value={vents} min={1} max={9} onChange={setVents} />
        <div className="space-y-2">
          <Toggle label="Reassess at a time-limited trial" on={reassess} onChange={setReassess} hint="Reallocate from patients gaining <10 points" />
          <Toggle label="Reasonable modification of SOFA" on={modify} onChange={setModify} hint="Do not score Daniel's stable baseline deficit" />
        </div>
      </div>
      <div className="mt-3"><Segmented label="Allocation rule" value={rule} onChange={setRule} options={RULE_KEYS.map((k) => ({ v: k, l: SHORT[k] }))} /></div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="Expected survivors" value={res.survivors.toFixed(2)} />
        <Stat label="Lives saved by vents" value={res.saved.toFixed(2)} tone="hsl(150 60% 38%)" />
        <Stat label="Expected life-years" value={res.lifeYears.toFixed(0)} />
      </div>
      <div className="mt-3">
        <Verdict tone={info.legal} title={`${info.label}: ${info.legal === 'stop' ? 'unlawful' : info.legal === 'warn' ? 'lawful but flawed' : 'defensible'}`}>
          {info.note}
          {res.excluded.length > 0 && <div className="mt-1">Excluded without assessment: {res.excluded.map((id) => byId[id].name).join(', ')}.</div>}
          {res.reallocated.length > 0 && <div className="mt-1">Reallocated after the trial: {res.reallocated.map((m) => `${byId[m.from].name} → ${byId[m.to].name}`).join('; ')}. Palliative care continues for anyone taken off.</div>}
        </Verdict>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="text-xs text-muted-foreground"><tr><th className="py-1">Rank</th><th>Patient</th><th>SOFA</th><th>Survival with / without</th><th>Gain</th><th>Ventilator</th></tr></thead>
          <tbody>
            {res.order.map((id) => {
              const p = byId[id];
              const has = res.allocated.includes(id);
              const ex = res.excluded.includes(id);
              return (
                <tr key={id} className={cn('border-t', has && 'bg-emerald-500/10')}>
                  <td className="py-1 tabular-nums">{rank.get(id)}</td>
                  <td><div className="font-medium">{p.name}, {p.age}</div><div className="text-xs text-muted-foreground">{[p.hcw && 'ICU nurse', p.disability].filter(Boolean).join(' · ')}</div></td>
                  <td className="tabular-nums">{p.sofa}</td>
                  <td className="tabular-nums">{Math.round(p.pVent * 100)}% / {Math.round(p.pNo * 100)}%</td>
                  <td className="tabular-nums">{Math.round((p.pVent - p.pNo) * 100)}</td>
                  <td>{ex ? <Pill tone="stop">Excluded</Pill> : has ? <Pill tone="ok">Yes</Pill> : <Pill tone="info">Waiting</Pill>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <figure className="mt-3">
        <svg viewBox={`0 0 ${W} ${RULE_KEYS.length * rh + 6}`} className="h-auto w-full" role="img" aria-label="Lives saved by each allocation rule">
          {all.map(({ k, r }, i) => {
            const y = 3 + i * rh;
            const w = (r.saved / maxSaved) * (W - 150);
            const c = TRI_RULES[k].legal === 'stop' ? 'hsl(350 70% 52%)' : TRI_RULES[k].legal === 'warn' ? 'hsl(45 90% 48%)' : 'hsl(150 55% 40%)';
            return (
              <g key={k} opacity={k === rule ? 1 : 0.7}>
                <text x={0} y={y + 15} fontSize={11} fill="currentColor" fontWeight={k === rule ? 700 : 400}>{SHORT[k]}</text>
                <rect x={95} y={y + 4} width={W - 150} height={15} rx={4} className="fill-muted" />
                <rect x={95} y={y + 4} width={Math.max(0, w)} height={15} rx={4} fill={c} />
                <text x={W - 50} y={y + 15} fontSize={11} fill="currentColor">{r.saved.toFixed(2)}</text>
              </g>
            );
          })}
        </svg>
        <figcaption className="text-xs text-muted-foreground">Expected lives saved compared with no ventilators, for {vents} ventilator{vents > 1 ? 's' : ''}. Green: defensible; amber: lawful but flawed; red: unlawful. Survival estimates are synthetic; real protocols use individualized clinical assessment by a triage team.</figcaption>
      </figure>
      <Cite ids={['pr-ecfr-8456', 'pr-ocr-al']} className="mt-2" />
    </Frame>
  );
}

/* ═════════════ Restriction ladder ═════════════ */
interface Scenario { label: string; story: string; best: RungKey; why: string }
const SCEN: Scenario[] = [
  { label: 'TB, stopped pills', story: 'Smear-positive TB. He stopped his medicines because he works two jobs and cannot reach the clinic. He wants treatment.', best: 'support', why: 'He is willing; the barrier is logistics. Supported directly observed therapy (video or at work), transport and wage or food support address the risk with the least restriction.' },
  { label: 'Measles exposure', story: 'Unvaccinated college student, asymptomatic, whose roommate has measles. She agrees to stay home.', best: 'voluntary', why: 'Exposed, not sick: quarantine for 21 days after exposure. She agrees, so voluntary home quarantine with monitoring and support is enough; a formal order is held in reserve.' },
  { label: 'Ebola contact refuses', story: 'Close contact of an Ebola patient, within 21 days of exposure, refuses daily temperature checks and plans to fly home.', best: 'order', why: 'Voluntary measures have failed and the risk is serious, so a written health-officer order for quarantine with monitoring is proportionate, with notice, a right to a hearing and support.' },
  { label: 'TB, broke isolation', story: 'Smear-positive TB patient under a home isolation order has twice gone back to a crowded workplace and refuses DOT.', best: 'confine', why: 'Less restrictive steps, including an order, have failed and others are exposed. Court-ordered confinement for treatment until noninfectious, with counsel and periodic review, is now proportionate.' },
];
const CHECKS = [
  { k: 'threat', l: 'A real, serious threat to others' },
  { k: 'least', l: 'Less restrictive options tried or clearly inadequate' },
  { k: 'due', l: 'Written notice, right to a hearing and to counsel' },
  { k: 'support', l: 'Food, housing, wages and medical care provided' },
  { k: 'limit', l: 'Time-limited and reviewed; ends when the threat ends' },
];

export function RestrictionLadder() {
  const [si, setSi] = useState(0);
  const [pick, setPick] = useState<RungKey | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const s = SCEN[si];
  const c = pick ? ladderCheck(s.best, pick) : null;
  const n = CHECKS.filter((x) => checks[x.k]).length;
  const coercive = pick === 'order' || pick === 'confine' || pick === 'criminal';
  const H = RUNGS.length * 44 + 10;
  return (
    <Frame id="restriction-ladder" title="Restriction ladder" sub="Pick the least restrictive measure that works, then check the safeguards." src={['pr-jacobson', 'pr-cdc-iq', 'pr-iom-csc']}>
      <Presets items={SCEN.map((x) => ({ label: x.label, v: x }))} active={si} onPick={(_, i) => { setSi(i); setPick(null); setChecks({}); }} label="Scenario" />
      <p className="mt-3 text-sm">{s.story}</p>
      <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <svg viewBox={`0 0 360 ${H}`} className="h-auto w-full" role="group" aria-label="Ladder of public health measures, least to most restrictive">
          <line x1={20} x2={20} y1={4} y2={H - 4} stroke="hsl(var(--foreground) / 0.4)" strokeWidth={3} />
          <line x1={340} x2={340} y1={4} y2={H - 4} stroke="hsl(var(--foreground) / 0.4)" strokeWidth={3} />
          {[...RUNGS].reverse().map((r, k) => {
            const i = RUNGS.length - 1 - k;
            const y = 8 + k * 44;
            const on = pick === r.k;
            const best = pick && r.k === s.best;
            const hue = 140 - i * 28;
            return (
              <g key={r.k} role="button" tabIndex={0} aria-pressed={on} aria-label={`Rung ${i + 1}: ${r.label}`} className="cursor-pointer outline-none" onClick={() => setPick(r.k)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPick(r.k); } }}>
                <rect x={26} y={y} width={308} height={36} rx={8} fill={`hsl(${hue} 70% 50% / ${on ? 0.45 : 0.15})`} stroke={best ? 'hsl(150 60% 35%)' : on ? 'hsl(var(--foreground))' : 'transparent'} strokeWidth={2} />
                <foreignObject x={32} y={y + 2} width={296} height={32}><div className="flex h-full items-center text-[11px] leading-tight">{i + 1}. {r.label}</div></foreignObject>
              </g>
            );
          })}
        </svg>
        <div className="min-w-0 space-y-2">
          {c === null ? <Verdict tone="info" title="Choose a rung">Start at the bottom: what is the least restrictive measure likely to protect others here?</Verdict> : (
            <Verdict tone={c === 0 ? 'ok' : c > 0 ? 'stop' : 'warn'} title={c === 0 ? 'Proportionate' : c > 0 ? 'More restrictive than needed' : 'Not enough to protect others'}>
              {s.why}
            </Verdict>
          )}
          {coercive && (
            <fieldset className="rounded-xl border p-3">
              <legend className="px-1 text-sm font-medium">Safeguards for a coercive measure ({n}/{CHECKS.length})</legend>
              {CHECKS.map((x) => (
                <label key={x.k} className="flex items-start gap-2 py-0.5 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={!!checks[x.k]} onChange={(e) => setChecks({ ...checks, [x.k]: e.target.checked })} />{x.l}</label>
              ))}
              <p className={cn('mt-1 text-xs', n === CHECKS.length ? 'text-emerald-700 dark:text-emerald-300' : 'text-muted-foreground')}>
                {n === CHECKS.length ? 'All safeguards in place.' : 'Jacobson allows coercion only when it is not arbitrary or oppressive; missing safeguards invite a court to overturn the order.'}
              </p>
            </fieldset>
          )}
          {pick === 'criminal' && <p className="text-sm">Prosecution punishes past conduct and does not treat disease; it is a last resort for deliberate, repeated endangerment.</p>}
        </div>
      </div>
    </Frame>
  );
}
