import { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { Frame, Stat } from '../Frame';
import { Segmented, Slider, Toggle, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import {
  emtalaCheck, restraintLimit, renewalSchedule, RESTRAINT_CAP_H, FACE_TO_FACE_H, claimViable,
  type Arrival, type EmtalaInput, type ClaimKind, type ElementSet, type RestraintKind,
} from '@/lib/clinical/law';
import { Presets, Tick } from './ui';

/* ═════════════ 1. EMTALA walker */
const BASE: EmtalaInput = { arrival: 'ed', insuranceFirst: false, mseByQmp: true, emc: true, stabilized: false, transfer: true, certified: true, receivingAccepted: true, recordsSent: true, qualifiedTransport: true, specialtyRefused: false };
const EMTALA_PRESETS: { label: string; v: Partial<EmtalaInput> }[] = [
  { label: 'Proper STEMI transfer', v: {} },
  { label: 'Insurance before triage', v: { insuranceFirst: true, transfer: false, stabilized: true } },
  { label: 'Collapse in parking lot, ignored', v: { arrival: 'lot', mseByQmp: false, transfer: false } },
  { label: 'Labor sent to insurer’s hospital', v: { certified: false } },
  { label: 'Transfer, no acceptance, by car', v: { receivingAccepted: false, qualifiedTransport: false } },
  { label: 'Burn center refuses', v: { specialtyRefused: true } },
  { label: 'Off-campus clinic', v: { arrival: 'offsite' } },
  { label: 'Admitted inpatient', v: { arrival: 'inpatient' } },
];
const SPOTS: { a: Arrival; label: string; x: number; y: number; w: number; h: number }[] = [
  { a: 'ed', label: 'Emergency dept', x: 230, y: 110, w: 110, h: 50 },
  { a: 'inpatient', label: 'Inpatient tower', x: 230, y: 50, w: 110, h: 55 },
  { a: 'lot', label: 'Parking lot', x: 360, y: 140, w: 90, h: 60 },
  { a: 'offsite', label: 'Off-campus clinic', x: 510, y: 40, w: 100, h: 44 },
];

function CampusMap({ arrival, onPick }: { arrival: Arrival; onPick: (a: Arrival) => void }) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <svg viewBox="0 0 640 230" className="h-auto w-full min-w-[460px]" role="group" aria-label="Hospital campus map: choose where the person arrives">
        <circle cx={285} cy={115} r={175} fill="hsl(5 70% 50% / 0.06)" stroke="hsl(5 70% 50%)" strokeDasharray="6 4" />
        <text x={285} y={222} textAnchor="middle" fontSize={11} fill="currentColor" opacity={0.75}>Campus: within 250 yards of the main buildings (42 CFR 413.65(a)(2))</text>
        <path d="M 110 200 L 470 200" stroke="currentColor" strokeOpacity={0.2} strokeWidth={8} />
        {SPOTS.map((s) => {
          const on = s.a === arrival;
          return (
            <g key={s.a} role="button" tabIndex={0} aria-pressed={on} aria-label={s.label} className="cursor-pointer"
              onClick={() => onPick(s.a)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(s.a); } }}>
              <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={8} fill={on ? 'hsl(5 70% 50%)' : 'hsl(var(--muted))'} stroke={on ? 'hsl(5 70% 40%)' : 'currentColor'} strokeOpacity={on ? 1 : 0.3} strokeWidth={on ? 2.5 : 1} style={{ transition: 'all .3s' }} />
              <text x={s.x + s.w / 2} y={s.y + s.h / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={on ? 'white' : 'currentColor'}>{s.label}</text>
            </g>
          );
        })}
        {arrival === 'lot' && <circle cx={420} cy={185} r={7} fill="hsl(var(--foreground))"><animate attributeName="r" values="5;9;5" dur="1.2s" repeatCount="indefinite" /></circle>}
      </svg>
    </div>
  );
}

const STAGES = ['Comes to ED', 'Screening exam', 'Emergency condition?', 'Stabilize', 'Transfer'];

export function EmtalaWalker() {
  const [x, setX] = useState<EmtalaInput>(BASE);
  const set = <K extends keyof EmtalaInput>(k: K, v: EmtalaInput[K]) => setX((p) => ({ ...p, [k]: v }));
  const r = emtalaCheck(x);
  const tone: Tone = !r.applies ? 'info' : r.violations.length ? 'stop' : 'ok';
  return (
    <Frame id="emtala-walker" title="EMTALA walker" sub="Tap where the person arrives, then step through screening, stabilization and transfer. Violations light up." src={['lw-emtala', 'lw-489-24', 'lw-413-65']}>
      <div className="space-y-3">
        <Presets items={EMTALA_PRESETS} onPick={(v) => setX({ ...BASE, ...v })} />
        <CampusMap arrival={x.arrival} onPick={(a) => set('arrival', a)} />
        <div className="min-w-0 overflow-x-auto">
          <svg viewBox="0 0 640 50" className="h-auto w-full min-w-[460px]" role="img" aria-label={`Pathway reached stage ${r.stage} of 4`}>
            {STAGES.map((s, i) => {
              const reached = r.applies && i <= r.stage;
              const bad = reached && r.violations.length > 0 && i === r.stage;
              const cx = 64 + i * 128;
              return (
                <g key={s}>
                  {i > 0 && <line x1={cx - 128 + 16} x2={cx - 16} y1={18} y2={18} stroke="currentColor" strokeOpacity={reached ? 0.7 : 0.15} strokeWidth={2} style={{ transition: 'all .4s' }} />}
                  <circle cx={cx} cy={18} r={12} fill={bad ? 'hsl(0 70% 50%)' : reached ? 'hsl(150 60% 42%)' : 'hsl(var(--muted))'} style={{ transition: 'all .4s' }} />
                  <text x={cx} y={22} textAnchor="middle" fontSize={11} fill={reached ? 'white' : 'currentColor'} fontWeight={700}>{i + 1}</text>
                  <text x={cx} y={44} textAnchor="middle" fontSize={10} fill="currentColor">{s}</text>
                </g>
              );
            })}
          </svg>
        </div>
        {r.applies && (
          <div className="grid gap-2 sm:grid-cols-2">
            <Toggle label="Registration asked about insurance before screening" on={x.insuranceFirst} onChange={(v) => set('insuranceFirst', v)} />
            <Toggle label="Screening exam by a qualified medical person" on={x.mseByQmp} onChange={(v) => set('mseByQmp', v)} />
            <Toggle label="Emergency medical condition found" hint="For labor: stable only after delivery, including the placenta" on={x.emc} onChange={(v) => set('emc', v)} />
            {x.emc && <Toggle label="Stabilized here" on={x.stabilized} onChange={(v) => set('stabilized', v)} />}
            {x.emc && <Toggle label="Transferred to another hospital" on={x.transfer} onChange={(v) => set('transfer', v)} />}
            {x.emc && x.transfer && !x.stabilized && (
              <>
                <Toggle label="Physician certified benefits outweigh risks" hint="Or the patient asked in writing" on={x.certified} onChange={(v) => set('certified', v)} />
                <Toggle label="Receiving hospital accepted, has space and staff" on={x.receivingAccepted} onChange={(v) => set('receivingAccepted', v)} />
                <Toggle label="Records sent" on={x.recordsSent} onChange={(v) => set('recordsSent', v)} />
                <Toggle label="Qualified personnel and equipment" on={x.qualifiedTransport} onChange={(v) => set('qualifiedTransport', v)} />
              </>
            )}
            {x.emc && x.transfer && <Toggle label="Specialized center with capacity refused" on={x.specialtyRefused} onChange={(v) => set('specialtyRefused', v)} />}
          </div>
        )}
        <Verdict tone={tone} title={!r.applies ? 'EMTALA does not apply here' : r.violations.length ? `${r.violations.length} EMTALA violation${r.violations.length > 1 ? 's' : ''}` : 'Meets EMTALA'}>
          {r.violations.length > 0 && <ul className="list-disc space-y-0.5 pl-5">{r.violations.map((s) => <li key={s}><b>{s}</b></li>)}</ul>}
          <ul className="mt-1 list-disc space-y-0.5 pl-5">{r.ok.map((s) => <li key={s}>{s}</li>)}</ul>
        </Verdict>
        <p className="text-xs text-muted-foreground">Penalties: up to $136,886 per violation for hospitals of 100+ beds and physicians, $68,445 under 100 beds (2026); physician exclusion for gross and flagrant or repeated violations; patients may sue the hospital within 2 years.</p>
      </div>
    </Frame>
  );
}

/* ═════════════ 2. Restraint timer */
const ALTERNATIVES = ['Verbal de-escalation and a calm space', 'Treat causes: pain, hypoxia, retention, withdrawal', 'Family or a sitter at the bedside', 'Hide or protect lines and tubes'];

function Dial({ age, hour, kind }: { age: number; hour: number; kind: RestraintKind }) {
  const R = 80, C = 100;
  const pt = (h: number, r = R) => { const a = (h / RESTRAINT_CAP_H) * 2 * Math.PI - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  const arc = (h0: number, h1: number) => {
    const [x0, y0] = pt(h0), [x1, y1] = pt(h1);
    return `M ${x0} ${y0} A ${R} ${R} 0 ${h1 - h0 > 12 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  const step = restraintLimit(age);
  const starts = kind === 'violent' ? renewalSchedule(age) : [];
  const [hx, hy] = pt(Math.min(hour, RESTRAINT_CAP_H), R - 14);
  const [fx, fy] = pt(FACE_TO_FACE_H, R + 12);
  return (
    <svg viewBox="0 0 200 200" className="mx-auto h-auto w-full max-w-[260px]" role="img" aria-label={`24-hour restraint clock at hour ${hour}`}>
      <circle cx={C} cy={C} r={R} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={14} />
      {starts.map((s, i) => (
        <path key={s} d={arc(s + 0.05, Math.min(RESTRAINT_CAP_H, s + step) - 0.05)} fill="none" stroke={`hsl(${i % 2 ? 5 : 25} 75% 52%)`} strokeWidth={14} opacity={s < hour ? 1 : 0.35} style={{ transition: 'opacity .3s' }} />
      ))}
      {[0, 6, 12, 18].map((h) => { const [x, y] = pt(h, R - 26); return <text key={h} x={x} y={y + 4} textAnchor="middle" fontSize={10} fill="currentColor" opacity={0.6}>{h}h</text>; })}
      {kind === 'violent' && <><circle cx={fx} cy={fy} r={5} fill="hsl(210 80% 50%)" /><text x={fx + 8} y={fy - 4} fontSize={9} fill="currentColor">1 h</text></>}
      <line x1={C} y1={C} x2={hx} y2={hy} stroke="hsl(var(--foreground))" strokeWidth={3} strokeLinecap="round" style={{ transition: 'all .3s' }} />
      <circle cx={C} cy={C} r={5} fill="hsl(var(--foreground))" />
      <text x={C} y={C + 24} textAnchor="middle" fontSize={14} fontWeight={700} fill="currentColor">{hour.toFixed(1)} h</text>
    </svg>
  );
}

export function RestraintTimer() {
  const [age, setAge] = useState(72);
  const [kind, setKind] = useState<RestraintKind>('violent');
  const [hour, setHour] = useState(0);
  const [run, setRun] = useState(false);
  const [alts, setAlts] = useState<string[]>([]);
  const [f2f, setF2f] = useState(false);
  const [prn, setPrn] = useState(false);
  const [seclusion, setSeclusion] = useState(false);
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setHour((h) => { if (h >= 25) { setRun(false); return h; } return Math.round((h + 0.25) * 100) / 100; }), 250);
    return () => clearInterval(t);
  }, [run]);
  const step = restraintLimit(age);
  const orderNo = Math.floor(hour / step) + 1;
  const nextExpiry = Math.min(RESTRAINT_CAP_H, orderNo * step);
  const alarms: string[] = [];
  if (prn) alarms.push('PRN or standing restraint orders are prohibited: each episode needs its own order.');
  if (alts.length === 0) alarms.push('No less restrictive measure tried or judged ineffective.');
  if (kind === 'violent') {
    if (hour > FACE_TO_FACE_H && !f2f) alarms.push('Face-to-face evaluation overdue (due within 1 hour of starting).');
    if (hour >= RESTRAINT_CAP_H) alarms.push('24 hours reached: a physician or licensed practitioner must see and assess the patient before any new order.');
  }
  if (seclusion) alarms.push('Restraint plus seclusion at the same time: continuous in-person or audio-video monitoring required.');
  const band = age >= 18 ? '18 and older' : age >= 9 ? '9 to 17' : 'under 9';
  return (
    <Frame id="restraint-timer" title="Restraint order timer" sub="Alternatives first. Then the CMS clock: order length by age, the 1-hour face-to-face, and the 24-hour reassessment." src={['lw-482-13']}>
      <div className="space-y-3">
        <Presets items={[{ label: 'Delirious adult, 72', v: 72 }, { label: 'Teen, 12', v: 12 }, { label: 'Child, 6', v: 6 }, { label: 'Just 18', v: 18 }]} onPick={(a) => { setAge(a); setHour(0); setRun(false); setF2f(false); }} />
        <div className="space-y-1">
          <div className="text-sm font-medium">Tried first (at least one)</div>
          <div className="grid gap-1 sm:grid-cols-2">{ALTERNATIVES.map((a) => <Tick key={a} on={alts.includes(a)} onClick={() => setAlts(alts.includes(a) ? alts.filter((x) => x !== a) : [...alts, a])} label={a} />)}</div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-3">
            <Slider label="Patient age" value={age} min={2} max={95} unit=" y" onChange={setAge} />
            <Segmented label="Reason" value={kind} onChange={setKind} options={[{ v: 'violent', l: 'Violent or self-destructive' }, { v: 'nonviolent', l: 'Non-violent (medical device)' }]} />
            <Slider label="Hours since restraint began" value={hour} min={0} max={25} step={0.25} unit=" h" onChange={(h) => { setRun(false); setHour(h); }} />
            <div className="flex gap-2">
              <Button variant="soft" onClick={() => setRun(!run)} aria-label={run ? 'Pause clock' : 'Run clock'}>{run ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button>
              <Button variant="outline" onClick={() => { setRun(false); setHour(0); setF2f(false); }} aria-label="Reset clock"><RotateCcw className="h-4 w-4" /></Button>
            </div>
            {kind === 'violent' && <Toggle label="Face-to-face evaluation done" hint="Physician, licensed practitioner or trained RN" on={f2f} onChange={setF2f} />}
            <Toggle label="Order written as PRN" on={prn} onChange={setPrn} />
            <Toggle label="Also in seclusion" on={seclusion} onChange={setSeclusion} />
          </div>
          <div className="space-y-2">
            <Dial age={age} hour={hour} kind={kind} />
            {kind === 'violent' ? (
              <div className="grid grid-cols-2 gap-2">
                <Stat label={`Order length (${band})`} value={`${step} h`} />
                <Stat label="Current order" value={hour >= RESTRAINT_CAP_H ? 'New assessment' : `#${orderNo}, ends ${nextExpiry} h`} />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Non-violent restraint (for example, to protect a line) is ordered and renewed under hospital policy; the 4/2/1-hour limits and the 1-hour face-to-face apply to violent or self-destructive behavior.</p>
            )}
          </div>
        </div>
        <div aria-live="polite">
          {alarms.length ? (
            <Verdict tone="stop" title={`${alarms.length} alarm${alarms.length > 1 ? 's' : ''}`}><ul className="list-disc space-y-0.5 pl-5">{alarms.map((a) => <li key={a}>{a}</li>)}</ul></Verdict>
          ) : (
            <Verdict tone="ok" title="On track">Remove restraint as soon as the behavior resolves, whatever time is left on the order. Deaths during or within 24 hours of restraint go to CMS by close of the next business day.</Verdict>
          )}
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ 3. Malpractice elements */
const EL: { k: keyof ElementSet; l: string; ic: string }[] = [
  { k: 'duty', l: 'Duty', ic: 'A physician-patient relationship existed' },
  { k: 'breach', l: 'Breach', ic: 'Care fell below what a reasonable physician would do' },
  { k: 'causation', l: 'Causation', ic: 'The breach caused the injury' },
  { k: 'damages', l: 'Damages', ic: 'Real harm: injury, cost, pain' },
];
const IC_LABEL: Record<keyof ElementSet, string> = { duty: 'Physician-patient relationship and a duty to disclose', breach: 'A material risk was not disclosed', causation: 'A prudent patient, informed, would have declined, and that risk happened', damages: 'The undisclosed risk caused real harm' };
interface MalCase { label: string; kind: ClaimKind; e: ElementSet; res: [boolean, boolean, boolean]; note: string }
const MAL_PRESETS: MalCase[] = [
  { label: 'Missed MI, sent home', kind: 'negligence', e: { duty: true, breach: true, causation: true, damages: true }, res: [false, false, false], note: 'Typical diagnostic-error claim: all four elements need expert support.' },
  { label: 'Known complication, done right', kind: 'negligence', e: { duty: true, breach: false, causation: true, damages: true }, res: [false, false, false], note: 'A bad outcome without breach is not malpractice.' },
  { label: 'Retained sponge', kind: 'res-ipsa', e: { duty: true, breach: false, causation: true, damages: true }, res: [true, true, true], note: 'Res ipsa loquitur lets the jury infer breach.' },
  { label: 'Undisclosed paralysis risk', kind: 'informed-consent', e: { duty: true, breach: true, causation: true, damages: true }, res: [false, false, false], note: 'Canterbury v. Spence: a material risk a reasonable patient would want to know, and a prudent patient would have declined.' },
  { label: 'Wrong dose, caught in time', kind: 'negligence', e: { duty: true, breach: true, causation: false, damages: false }, res: [false, false, false], note: 'A near miss: breach without harm leaves nothing to recover.' },
  { label: 'Curbside chat, no patient', kind: 'negligence', e: { duty: false, breach: true, causation: true, damages: true }, res: [false, false, false], note: 'An informal hallway consult usually creates no physician-patient relationship.' },
];
const RES = ['Injury does not usually happen without negligence', 'Instrument was in the defendant’s exclusive control', 'The patient did not contribute'];

export function MalpracticeElements() {
  const [c, setC] = useState<MalCase>(MAL_PRESETS[0]);
  const res = c.kind === 'res-ipsa' && c.res.every(Boolean);
  const v = claimViable(c.e, c.kind, res);
  const toggle = (k: keyof ElementSet) => setC({ ...c, label: '', note: '', e: { ...c.e, [k]: !c.e[k] } });
  return (
    <Frame id="malpractice-elements" title="Malpractice elements" sub="All four elements must be proven. Toggle them, or load a case." src={['lw-statpearls-mal', 'lw-resipsa', 'lw-canterbury']}>
      <div className="space-y-3">
        <Presets items={MAL_PRESETS.map((p) => ({ label: p.label, v: p }))} onPick={setC} />
        <Segmented label="Claim type" value={c.kind} onChange={(k) => setC({ ...c, kind: k, label: '', note: '' })} options={[{ v: 'negligence', l: 'Negligence' }, { v: 'informed-consent', l: 'Informed consent' }, { v: 'res-ipsa', l: 'Res ipsa loquitur' }]} />
        <div className="min-w-0 overflow-x-auto">
          <svg viewBox="0 0 640 70" className="h-auto w-full min-w-[420px]" role="img" aria-label={`Elements proven: ${EL.filter((x) => !v.missing.includes(x.k)).map((x) => x.l).join(', ') || 'none'}`}>
            {EL.map((x, i) => {
              const okEl = !v.missing.includes(x.k);
              const inferred = x.k === 'breach' && !c.e.breach && res;
              return (
                <g key={x.k}>
                  {i > 0 && <text x={i * 160 - 4} y={34} textAnchor="middle" fontSize={18} fill="currentColor" opacity={0.5}>+</text>}
                  <rect x={i * 160 + 10} y={10} width={136} height={40} rx={10} fill={okEl ? 'hsl(150 60% 42%)' : 'hsl(0 70% 50% / 0.15)'} stroke={okEl ? 'none' : 'hsl(0 70% 50%)'} strokeDasharray={okEl ? undefined : '4 3'} style={{ transition: 'all .3s' }} />
                  <text x={i * 160 + 78} y={35} textAnchor="middle" fontSize={13} fontWeight={700} fill={okEl ? 'white' : 'currentColor'}>{x.l}{inferred ? ' (inferred)' : ''}</text>
                </g>
              );
            })}
            <text x={320} y={66} textAnchor="middle" fontSize={10} fill="currentColor" opacity={0.7}>{v.viable ? 'All four present' : `Missing: ${v.missing.join(', ')}`}</text>
          </svg>
        </div>
        <div className="grid gap-1 sm:grid-cols-2">
          {EL.map((x) => <Tick key={x.k} on={c.e[x.k]} onClick={() => toggle(x.k)} label={x.l} hint={c.kind === 'informed-consent' ? IC_LABEL[x.k] : x.ic} />)}
        </div>
        {c.kind === 'res-ipsa' && (
          <div className="space-y-1">
            <div className="text-sm font-medium">Res ipsa conditions</div>
            {RES.map((r, i) => <Tick key={r} on={c.res[i]} onClick={() => { const n = [...c.res] as [boolean, boolean, boolean]; n[i] = !n[i]; setC({ ...c, label: '', note: '', res: n }); }} label={r} />)}
          </div>
        )}
        <div aria-live="polite">
          <Verdict tone={v.viable ? 'warn' : 'info'} title={v.viable ? 'Viable claim: every element can be argued' : `Claim fails: no ${v.missing.join(', ')}`}>
            {c.note && <p className={cn('mb-1')}>{c.note}</p>}
            Statutes of limitations vary by state, usually with a discovery rule and longer windows for minors. Good Samaritan laws shield good-faith, unpaid emergency help from ordinary-negligence claims.
          </Verdict>
        </div>
      </div>
    </Frame>
  );
}
