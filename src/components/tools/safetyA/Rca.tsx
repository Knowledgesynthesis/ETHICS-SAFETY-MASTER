import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { Frame, Stat } from '../Frame';
import { Segmented, Slider, Toggle, Verdict } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { gradeActions, hazardScore, hfmeaDecision, paretoRpn, rpn, type FailureMode, type Strength } from '@/lib/clinical/safetyA';
import { Pill, Presets, STRENGTH_HUE, STRENGTH_LABEL } from './shared';

/* ═════════════ Fishbone + action hierarchy */
type Bone = 'people' | 'task' | 'equipment' | 'environment' | 'organization' | 'patient' | 'communication';
const BONES: { id: Bone; label: string; hint: string }[] = [
  { id: 'people', label: 'People (staff)', hint: 'Knowledge, skills, fatigue, health' },
  { id: 'task', label: 'Task & technology', hint: 'Task design, protocols, EHR workflow' },
  { id: 'equipment', label: 'Equipment', hint: 'Devices, pumps, supplies, maintenance' },
  { id: 'environment', label: 'Environment', hint: 'Layout, noise, interruptions, storage' },
  { id: 'organization', label: 'Organization', hint: 'Staffing, budget, culture, standardization' },
  { id: 'patient', label: 'Patient', hint: 'Condition, age, language, weight' },
  { id: 'communication', label: 'Team & communication', hint: 'Handoffs, read-back, hierarchy' },
];
const FACTORS: { id: string; short: string; text: string; accept: Bone[]; why: string }[] = [
  { id: 'f1', short: '23rd hour of call', text: 'Resident in the 23rd hour of a 24-hour call', accept: ['people'], why: 'Fatigue is an individual (staff) factor; its upstream cause (schedule design) is organizational.' },
  { id: 'f2', short: 'Free-text order', text: 'Order entered as free text, bypassing the dose-range check', accept: ['task'], why: 'An EHR workflow that allows a bypass is a task-and-technology factor.' },
  { id: 'f3', short: 'Old pump library', text: 'Smart-pump drug library out of date, no hard limit for morphine', accept: ['equipment'], why: 'Device configuration is an equipment factor.' },
  { id: 'f4', short: 'Mixed stock pocket', text: 'Two morphine concentrations stocked in the same cabinet pocket', accept: ['environment', 'equipment'], why: 'Storage layout is work environment (some teams file it under supplies/equipment).' },
  { id: 'f5', short: 'Interruptions', text: 'Constant interruptions at the order-verification station', accept: ['environment'], why: 'Noise and interruptions are work-environment factors.' },
  { id: 'f6', short: '1 RPh for 3 units', text: 'One pharmacist covering three units overnight', accept: ['organization'], why: 'Staffing levels are set by management: organizational.' },
  { id: 'f7', short: 'No standard conc.', text: 'No single standard pediatric morphine concentration', accept: ['organization', 'task'], why: 'Lack of standardization is a management decision; it also makes the task harder.' },
  { id: 'f8', short: 'No read-back', text: 'Verbal order not read back', accept: ['communication'], why: 'Missing closed-loop communication is a team factor.' },
  { id: 'f9', short: 'Did not speak up', text: 'Nurse doubted the dose but did not question the attending', accept: ['communication', 'organization'], why: 'Steep hierarchy is a team/communication factor rooted in safety culture.' },
  { id: 'f10', short: 'Weight estimated', text: 'Child\'s weight estimated in triage, not measured', accept: ['patient', 'task'], why: 'A patient-level fact (no measured weight) created by a task gap.' },
  { id: 'f11', short: 'Budget deferred', text: 'Leadership deferred the pump-library budget twice', accept: ['organization'], why: 'Budget priorities are organizational latent conditions.' },
  { id: 'f12', short: 'Age 2, nonverbal', text: 'Child is 2 years old and cannot report symptoms', accept: ['patient'], why: 'Age and communication ability are patient characteristics.' },
];
const ACTIONS: { id: string; text: string; s: Strength; type: string }[] = [
  { id: 'a1', text: 'Smart pumps with mandatory drug library and hard dose limits', s: 'stronger', type: 'Forcing function' },
  { id: 'a2', text: 'Stock a single standard pediatric morphine concentration; remove the other', s: 'stronger', type: 'Standardize / simplify' },
  { id: 'a3', text: 'Rebuild the cabinet so look-alike concentrations cannot share a pocket', s: 'stronger', type: 'Architectural / physical change' },
  { id: 'a4', text: 'CMO funds the pump library and reviews compliance at monthly safety huddles', s: 'stronger', type: 'Tangible leadership involvement' },
  { id: 'a5', text: 'Weight field accepts kg only and blocks ordering without a measured weight', s: 'intermediate', type: 'Software enhancement' },
  { id: 'a6', text: 'Checklist for high-alert pediatric infusions', s: 'intermediate', type: 'Checklist / cognitive aid' },
  { id: 'a7', text: 'Mandatory read-back for verbal orders (closed loop)', s: 'intermediate', type: 'Standardized communication tool' },
  { id: 'a8', text: 'Add a second overnight pharmacist', s: 'intermediate', type: 'Increase staffing / reduce workload' },
  { id: 'a9', text: 'No-interruption zone for order verification', s: 'intermediate', type: 'Eliminate distractions' },
  { id: 'a10', text: 'Retrain residents on decimal points and trailing zeros', s: 'weaker', type: 'Training' },
  { id: 'a11', text: 'Memo reminding all staff to double-check opioid doses', s: 'weaker', type: 'New policy / memo' },
  { id: 'a12', text: 'Warning sticker on the morphine pocket', s: 'weaker', type: 'Warning' },
  { id: 'a13', text: 'Independent double check by a second nurse for all opioids', s: 'weaker', type: 'Double check' },
  { id: 'a14', text: 'Suspend the resident', s: 'blame', type: 'Blame, not a system fix (just culture: this was human error)' },
];

export function FishboneRca() {
  const [placed, setPlaced] = useState<Record<string, Bone>>({});
  const [sel, setSel] = useState<string | null>(null);
  const [last, setLast] = useState<{ id: string; ok: boolean } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [graded, setGraded] = useState(false);
  const left = FACTORS.filter((f) => !placed[f.id]);
  const correct = FACTORS.filter((f) => placed[f.id] && f.accept.includes(placed[f.id])).length;
  const place = (b: Bone) => {
    if (!sel) return;
    const f = FACTORS.find((x) => x.id === sel)!;
    setPlaced((p) => ({ ...p, [sel]: b }));
    setLast({ id: sel, ok: f.accept.includes(b) });
    setSel(null);
  };
  const grade = useMemo(() => gradeActions(picked.map((id) => ACTIONS.find((a) => a.id === id)!.s)), [picked]);
  const lastF = last && FACTORS.find((f) => f.id === last.id);

  // fishbone geometry
  const W = 700, H = 300, spineY = 150, headX = 560;
  const top: Bone[] = ['people', 'task', 'equipment', 'environment'];
  const bottom: Bone[] = ['organization', 'patient', 'communication'];
  const boneX = (k: number, n: number) => 70 + k * ((headX - 110) / n);
  const items = (b: Bone) => FACTORS.filter((f) => placed[f.id] === b);
  return (
    <Frame id="fishbone-rca" title="Fishbone RCA builder" sub="Sentinel event: a 2-year-old receives a 10-fold IV morphine overdose, needs naloxone and PICU transfer. Tap a factor, then tap the bone it belongs on. Then pick corrective actions and see how strong they are." src={['sa-vincent1998', 'sa-ihi-qitoolkit', 'sa-rca2', 'sa-ihi-action']}>
      <div className="space-y-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Fishbone diagram with ${Object.keys(placed).length} of ${FACTORS.length} factors placed`}>
          <line x1={40} y1={spineY} x2={headX} y2={spineY} stroke="currentColor" strokeWidth={3} />
          <path d={`M${headX},${spineY - 34} L${W - 10},${spineY} L${headX},${spineY + 34} Z`} fill="hsl(0 70% 55% / .2)" stroke="hsl(0 70% 45%)" strokeWidth={2} />
          <text x={headX + 12} y={spineY - 4} fontSize={11} fontWeight={700} fill="currentColor">10-fold</text>
          <text x={headX + 12} y={spineY + 10} fontSize={11} fontWeight={700} fill="currentColor">overdose</text>
          {[...top.map((b, k) => ({ b, x: boneX(k, top.length), up: true })), ...bottom.map((b, k) => ({ b, x: boneX(k, bottom.length) + 40, up: false }))].map(({ b, x, up }) => {
            const yEnd = up ? 28 : H - 28;
            const meta = BONES.find((m) => m.id === b)!;
            const active = !!sel;
            return (
              <g key={b} onClick={() => place(b)} style={{ cursor: active ? 'pointer' : 'default' }}>
                <line x1={x} y1={yEnd} x2={x + 60} y2={spineY} stroke={active ? 'hsl(var(--primary))' : 'currentColor'} strokeWidth={active ? 3 : 2} opacity={0.8} />
                <text x={x - 4} y={up ? yEnd - 8 : yEnd + 16} fontSize={11} fontWeight={700} fill="currentColor">{meta.label}</text>
                {items(b).map((f, j) => {
                  const t = (j + 1) / (items(b).length + 1);
                  const px = x + 60 * t;
                  const py = yEnd + (spineY - yEnd) * t;
                  const ok = f.accept.includes(b);
                  return (
                    <g key={f.id}>
                      <line x1={px} y1={py} x2={px + 8} y2={py} stroke="currentColor" opacity={0.5} />
                      <text x={px + 10} y={py + 3} fontSize={8.5} fill={ok ? 'currentColor' : 'hsl(0 70% 50%)'}>{f.short}</text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>

        {left.length > 0 && (
          <>
            <div className="text-sm font-medium">{sel ? 'Now tap a category:' : 'Tap a contributing factor:'}</div>
            <div className="flex flex-wrap gap-1.5">
              {left.map((f) => (
                <button key={f.id} type="button" aria-pressed={sel === f.id} onClick={() => setSel(sel === f.id ? null : f.id)} className={cn('rounded-xl border px-2.5 py-1.5 text-left text-xs transition', sel === f.id ? 'border-primary bg-primary/10 font-semibold' : 'hover:bg-muted')}>{f.text}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {BONES.map((b) => (
                <button key={b.id} type="button" disabled={!sel} onClick={() => place(b.id)} className="rounded-xl border p-2 text-left text-xs transition enabled:hover:border-primary enabled:hover:bg-primary/5 disabled:opacity-50">
                  <span className="font-semibold">{b.label}</span><span className="block text-[11px] text-muted-foreground">{b.hint}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {lastF && (
          <div aria-live="polite" className={cn('rounded-xl border p-2 text-sm', last.ok ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-amber-500/40 bg-amber-500/10')}>
            <b>{last.ok ? 'Good fit. ' : `Better fit: ${lastF.accept.map((a) => BONES.find((b) => b.id === a)!.label).join(' or ')}. `}</b>{lastF.why}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{correct} / {Object.keys(placed).length} placements fit</span>
          <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { setPlaced({}); setLast(null); setSel(null); }}><RotateCcw className="h-3.5 w-3.5" /> Clear diagram</Button>
        </div>

        <div className="rounded-xl border p-3">
          <div className="mb-2 font-semibold">Corrective action plan: pick the actions you would write</div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {ACTIONS.map((a) => {
              const on = picked.includes(a.id);
              return (
                <button key={a.id} type="button" aria-pressed={on} onClick={() => { setGraded(false); setPicked((p) => (on ? p.filter((x) => x !== a.id) : [...p, a.id])); }} className={cn('flex items-start justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition', on ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                  <span>{a.text}</span>
                  {graded && on && <Pill hue={STRENGTH_HUE[a.s]} className="shrink-0">{STRENGTH_LABEL[a.s]}</Pill>}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2">
            <Button disabled={!picked.length} onClick={() => setGraded(true)}>Grade my plan</Button>
            <Button variant="ghost" onClick={() => { setPicked([]); setGraded(false); }}>Clear</Button>
          </div>
          {graded && (
            <div className="fade-in mt-3 space-y-2" aria-live="polite">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Stronger" value={grade.counts.stronger} tone="hsl(150 60% 40%)" />
                <Stat label="Intermediate" value={grade.counts.intermediate} tone="hsl(40 85% 45%)" />
                <Stat label="Weaker" value={grade.counts.weaker} tone="hsl(0 70% 50%)" />
                <Stat label="Mean strength (0-3)" value={grade.mean.toFixed(1)} />
              </div>
              <ul className="space-y-1 text-xs">
                {picked.map((id) => { const a = ACTIONS.find((x) => x.id === id)!; return <li key={id}><Pill hue={STRENGTH_HUE[a.s]} className="mr-1">{STRENGTH_LABEL[a.s]}</Pill>{a.type}: {a.text}</li>; })}
              </ul>
              <Verdict tone={grade.counts.blame ? 'stop' : grade.meetsStandard && grade.counts.stronger ? 'ok' : grade.meetsStandard ? 'info' : 'warn'} title={grade.counts.blame ? 'Punishing a slip is not a corrective action' : grade.meetsStandard ? (grade.counts.stronger ? 'Strong plan' : 'Meets the minimum; add a stronger action') : 'Below the standard: only weaker actions'}>
                RCA2 and the Joint Commission expect at least one stronger or intermediate action per analysis; training, memos, warnings and double checks alone rely on vigilance. Give every action an owner, a deadline and at least one process and one outcome measure (for example, % of morphine infusions run through the drug library; opioid-reversal events per 1,000 patient-days).
                {' '}<Cite ids={['sa-rca2', 'sa-tjc-se', 'sa-ihi-action']} />
              </Verdict>
            </div>
          )}
        </div>
      </div>
    </Frame>
  );
}

/* ═════════════ Five whys */
type WhyKind = 'system' | 'person' | 'symptom';
interface WhyLevel { q: string; options: { text: string; kind: WhyKind; fb: string }[] }
const CHAINS: Record<string, { title: string; event: string; levels: WhyLevel[]; root: string; action: string }> = {
  potassium: {
    title: 'Critical potassium',
    event: 'A 9-month-old\'s critical potassium of 6.9 mmol/L was not acted on for 4 hours.',
    levels: [
      { q: 'Why was the critical result not acted on?', options: [
        { text: 'The night resident did not check results.', kind: 'person', fb: 'Stops at a person. Ask why the system relied on someone checking.' },
        { text: 'The lab\'s call went to the day resident\'s pager after sign-out.', kind: 'system', fb: 'Good: a process failure you can trace.' },
        { text: 'The potassium was high.', kind: 'symptom', fb: 'That restates the event, not a cause.' },
      ] },
      { q: 'Why did the call go to the day resident?', options: [
        { text: 'The day resident forgot to forward the pager.', kind: 'person', fb: 'Person again. Why does safety depend on remembering?' },
        { text: 'The lab call list uses the admitting clinician, not the current covering one.', kind: 'system', fb: 'Yes: a design choice in the notification rule.' },
        { text: 'The lab was busy.', kind: 'symptom', fb: 'Vague; it does not explain the wrong recipient.' },
      ] },
      { q: 'Why does the list use the admitting clinician?', options: [
        { text: 'The EHR has no field for "current responsible clinician" that updates at handoff.', kind: 'system', fb: 'A technology gap.' },
        { text: 'Lab staff did not ask who was covering.', kind: 'person', fb: 'Blames the messenger; the lab had no source of truth to consult.' },
        { text: 'Nobody told the lab.', kind: 'symptom', fb: 'Who would, and how? Push to the mechanism.' },
      ] },
      { q: 'Why is there no updating field?', options: [
        { text: 'Handoff is done on paper and is not linked to EHR team assignment.', kind: 'system', fb: 'Process design: handoff and EHR are disconnected.' },
        { text: 'Residents do not update the EHR.', kind: 'person', fb: 'There is nothing for them to update.' },
        { text: 'Technology is hard.', kind: 'symptom', fb: 'Not actionable.' },
      ] },
      { q: 'Why is handoff not linked to the EHR?', options: [
        { text: 'The IT request has no owner or budget and was deprioritized twice.', kind: 'system', fb: 'Organizational root cause: leadership can fix this.' },
        { text: 'The chief resident never pushed for it.', kind: 'person', fb: 'Individual again; the priority-setting process is the lever.' },
        { text: 'It has always been this way.', kind: 'symptom', fb: 'Normalization, not a cause.' },
      ] },
    ],
    root: 'No owner or budget for linking care-team assignment to critical-result routing (organizational latent condition).',
    action: 'Stronger: route critical results automatically to the current responsible clinician from the EHR team assignment, with escalation to the charge nurse if unacknowledged in 15 minutes; leadership assigns an owner and a date.',
  },
  specimen: {
    title: 'Mislabeled specimen',
    event: 'A blood culture from one toddler was labeled with a sibling\'s name in a shared ED room; the sibling received antibiotics.',
    levels: [
      { q: 'Why was the tube mislabeled?', options: [
        { text: 'The nurse was careless.', kind: 'person', fb: 'Careless is a judgment, not a cause.' },
        { text: 'Labels for both siblings were printed in advance and kept at the bedside.', kind: 'system', fb: 'Good: batch labeling sets up the error.' },
        { text: 'There were two children.', kind: 'symptom', fb: 'True but not the mechanism.' },
      ] },
      { q: 'Why were labels printed in advance?', options: [
        { text: 'The only label printer is at the nursing station, far from the room.', kind: 'system', fb: 'Environment/equipment drives the workaround.' },
        { text: 'The nurse liked to save time.', kind: 'person', fb: 'Why does saving time require pre-printing? Look at the setup.' },
        { text: 'It was busy.', kind: 'symptom', fb: 'Vague.' },
      ] },
      { q: 'Why is the printer far away?', options: [
        { text: 'Bedside label printing with wristband scanning was never purchased for the pediatric ED.', kind: 'system', fb: 'Equipment decision.' },
        { text: 'Nobody complained.', kind: 'symptom', fb: 'Absence of complaints is not a cause.' },
        { text: 'The manager did not care.', kind: 'person', fb: 'Blame; ask how purchasing decisions are made.' },
      ] },
      { q: 'Why was bedside printing never purchased?', options: [
        { text: 'The capital request lacked data on near misses because they were rarely reported.', kind: 'system', fb: 'Reporting culture feeds investment decisions.' },
        { text: 'Finance said no.', kind: 'symptom', fb: 'Why? Push one level more.' },
        { text: 'The director was new.', kind: 'person', fb: 'Individual; the data pipeline is the lever.' },
      ] },
      { q: 'Why were near misses rarely reported?', options: [
        { text: 'Staff believed reports led to blame and never saw feedback.', kind: 'system', fb: 'Safety culture root cause.' },
        { text: 'Nurses are lazy about reporting.', kind: 'person', fb: 'Blame; reporting drops when people fear it.' },
        { text: 'Reporting is optional.', kind: 'symptom', fb: 'Reporting is always somewhat voluntary; the question is why people do not.' },
      ] },
    ],
    root: 'A blame-oriented reporting culture hid the near misses that would have justified bedside label printing.',
    action: 'Stronger: bedside label printing tied to a wristband scan (forcing function); intermediate: feedback loop on every report; leadership rounds on near misses.',
  },
};

export function FiveWhys() {
  const [chain, setChain] = useState<keyof typeof CHAINS>('potassium');
  const [path, setPath] = useState<number[]>([]);
  const [warn, setWarn] = useState<{ level: number; fb: string; kind: WhyKind } | null>(null);
  const [personHits, setPersonHits] = useState(0);
  const c = CHAINS[chain];
  const level = path.length;
  const done = level >= c.levels.length;
  const choose = (k: number) => {
    const o = c.levels[level].options[k];
    if (o.kind === 'system') { setPath([...path, k]); setWarn(null); }
    else { setWarn({ level, fb: o.fb, kind: o.kind }); if (o.kind === 'person') setPersonHits((n) => n + 1); }
  };
  const reset = (k: keyof typeof CHAINS) => { setChain(k); setPath([]); setWarn(null); setPersonHits(0); };
  return (
    <Frame id="five-whys" title="Five whys" sub="Keep asking why until you reach a cause the organization can change. Stopping at a person is the classic failed RCA." src={['sa-ihi-5whys', 'sa-card2017', 'sa-rca2']}>
      <div className="space-y-3">
        <Segmented value={chain} onChange={(v) => reset(v)} options={Object.entries(CHAINS).map(([k, v]) => ({ v: k as keyof typeof CHAINS, l: v.title }))} label="Event" />
        <div className="rounded-xl border-2 border-dashed p-3 text-sm font-medium">{c.event}</div>
        <ol className="space-y-1.5">
          {path.map((k, i) => (
            <li key={i} className="fade-in flex items-start gap-2 text-sm">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
              <span><span className="text-muted-foreground">{c.levels[i].q}</span><br /><b>{c.levels[i].options[k].text}</b></span>
            </li>
          ))}
        </ol>
        {!done ? (
          <div className="space-y-2">
            <div className="font-medium">Why #{level + 1}: {c.levels[level].q}</div>
            <div className="grid gap-2">
              {c.levels[level].options.map((o, k) => (
                <button key={o.text} type="button" onClick={() => choose(k)} className="rounded-xl border p-2.5 text-left text-sm transition hover:border-primary hover:bg-primary/5">{o.text}</button>
              ))}
            </div>
            {warn && warn.level === level && (
              <div aria-live="polite" className="flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2 text-sm">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span><b>{warn.kind === 'person' ? 'Stopped at the person. ' : 'That is a symptom. '}</b>{warn.fb}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="fade-in space-y-2" aria-live="polite">
            <Verdict tone={personHits ? 'info' : 'ok'} title="System-level cause reached">
              <span className="flex items-start gap-1"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {c.root}</span>
              <span className="mt-1 block">{c.action}</span>
              {personHits > 0 && <span className="mt-1 block">You picked a person-level answer {personHits} time{personHits > 1 ? 's' : ''}: in a real RCA that ends the inquiry early and yields &quot;retrain staff&quot;.</span>}
            </Verdict>
            <p className="text-sm text-muted-foreground">Limits: one linear chain finds one cause; real events have several contributing factors in parallel, and different people answer differently. Use it inside an RCA2 with a fishbone, not instead of one. Five is a habit, not a rule. <Cite ids={['sa-card2017', 'sa-ihi-5whys']} /></p>
            <Button variant="outline" onClick={() => reset(chain)}><RotateCcw className="h-4 w-4" /> Again</Button>
          </div>
        )}
      </div>
    </Frame>
  );
}

/* ═════════════ FMEA worksheet + HFMEA */
const MODES0: FailureMode[] = [
  { id: 'm1', label: 'Wrong insulin concentration prepared in pharmacy', s: 9, o: 3, d: 6 },
  { id: 'm2', label: 'Pump programmed at wrong rate (units/h vs mL/h)', s: 9, o: 4, d: 5 },
  { id: 'm3', label: 'Hourly glucose checks missed', s: 7, o: 5, d: 4 },
  { id: 'm4', label: 'Potassium not added to fluids when ordered', s: 8, o: 3, d: 4 },
  { id: 'm5', label: 'Tubing not primed: insulin binds plastic, child underdosed', s: 5, o: 5, d: 8 },
  { id: 'm6', label: 'Infusion stopped before subcutaneous insulin given', s: 7, o: 4, d: 6 },
];
const ANCHOR = {
  s: '1 = no effect · 5 = moderate harm · 10 = death or catastrophic',
  o: '1 = remote · 5 = occasional · 10 = almost certain',
  d: '1 = almost certain to be caught · 10 = almost certain NOT to be caught (inverted)',
};
const SEV4 = [{ v: '1', l: 'Minor' }, { v: '2', l: 'Moderate' }, { v: '3', l: 'Major' }, { v: '4', l: 'Catastrophic' }];
const PROB4 = [{ v: '1', l: 'Remote' }, { v: '2', l: 'Uncommon' }, { v: '3', l: 'Occasional' }, { v: '4', l: 'Frequent' }];

export function FmeaRpn() {
  const [modes, setModes] = useState<FailureMode[]>(MODES0);
  const [mode, setMode] = useState<'fmea' | 'hfmea'>('fmea');
  const [sel, setSel] = useState('m2');
  const [hs, setHs] = useState('3');
  const [hp, setHp] = useState('3');
  const [spw, setSpw] = useState(false);
  const [ctrl, setCtrl] = useState(false);
  const [obv, setObv] = useState(false);
  const rows = paretoRpn(modes);
  const total = rows.reduce((a, r) => a + r.rpn, 0);
  const upd = (id: string, k: 's' | 'o' | 'd', v: number) => setModes((ms) => ms.map((m) => (m.id === id ? { ...m, [k]: v } : m)));
  const score = hazardScore(Number(hs), Number(hp));
  const dec = hfmeaDecision(score, spw, ctrl, obv);
  const top = rows[0];
  // Pareto chart
  const W = 360, H = 180, pad = 28, bw = (W - pad * 2) / rows.length;
  const maxR = Math.max(...rows.map((r) => r.rpn), 1);
  return (
    <Frame id="fmea-rpn" title="FMEA worksheet: pediatric DKA insulin infusion" sub="A prospective look for what could fail before it does. Score each failure mode; the Pareto chart re-sorts live. Switch to the VA HFMEA scoring for the 4 × 4 hazard matrix and decision tree." src={['sa-ihi-fmea', 'sa-ihi-qitoolkit', 'sa-va-hfmea', 'sa-tjc-npg']}>
      <div className="space-y-3">
        <Segmented value={mode} onChange={setMode} options={[{ v: 'fmea', l: 'FMEA (RPN = S × O × D)' }, { v: 'hfmea', l: 'HFMEA (severity × probability)' }]} />
        {mode === 'fmea' ? (
          <>
            <Presets items={[{ label: 'Example scores', v: MODES0 }, { label: 'After fix: smart-pump limits on m2', v: MODES0.map((m) => (m.id === 'm2' ? { ...m, o: 2, d: 2 } : m)) }]} onPick={setModes} />
            <div className="grid gap-2 md:grid-cols-2">
              {modes.map((m) => {
                const r = rpn(m.s, m.o, m.d);
                return (
                  <div key={m.id} className="rounded-xl border p-2.5">
                    <div className="mb-1 flex items-start justify-between gap-2 text-sm"><span className="font-medium">{m.label}</span><span className="shrink-0 rounded-lg px-2 py-0.5 text-sm font-bold tabular-nums" style={{ background: `hsl(${Math.max(0, 140 - r / 3)} 70% 50% / .2)` }}>RPN {r}</span></div>
                    <div className="grid grid-cols-3 gap-2">
                      <Slider label="Sev" value={m.s} min={1} max={10} onChange={(v) => upd(m.id, 's', v)} />
                      <Slider label="Occ" value={m.o} min={1} max={10} onChange={(v) => upd(m.id, 'o', v)} />
                      <Slider label="Det" value={m.d} min={1} max={10} onChange={(v) => upd(m.id, 'd', v)} />
                    </div>
                  </div>
                );
              })}
            </div>
            <ul className="text-xs text-muted-foreground"><li><b>S</b> severity: {ANCHOR.s}</li><li><b>O</b> occurrence: {ANCHOR.o}</li><li><b>D</b> detection: {ANCHOR.d}</li></ul>
            <svg viewBox={`0 0 ${W} ${H + 40}`} className="h-auto w-full max-w-xl" role="img" aria-label={`Pareto chart of RPN; highest is ${top.label} at ${top.rpn}`}>
              {rows.map((r, k) => {
                const h = (r.rpn / maxR) * (H - 20);
                return (
                  <g key={r.id}>
                    <rect x={pad + k * bw + 4} y={H - h} width={bw - 8} height={h} rx={3} fill={`hsl(${Math.max(0, 140 - r.rpn / 3)} 65% 50%)`} />
                    <text x={pad + k * bw + bw / 2} y={H - h - 4} textAnchor="middle" fontSize={10} fontWeight={700} fill="currentColor">{r.rpn}</text>
                    <text x={pad + k * bw + bw / 2} y={H + 14} textAnchor="middle" fontSize={10} fill="currentColor">{r.id.toUpperCase()}</text>
                  </g>
                );
              })}
              <polyline fill="none" stroke="hsl(var(--foreground))" strokeWidth={1.5} points={rows.map((r, k) => `${pad + k * bw + bw / 2},${H - (r.cumPct / 100) * (H - 20)}`).join(' ')} />
              {rows.map((r, k) => <circle key={r.id} cx={pad + k * bw + bw / 2} cy={H - (r.cumPct / 100) * (H - 20)} r={2.5} fill="hsl(var(--foreground))" />)}
              <line x1={pad} x2={W - pad} y1={H - 0.8 * (H - 20)} y2={H - 0.8 * (H - 20)} stroke="currentColor" strokeDasharray="4 3" opacity={0.4} />
              <text x={W - pad} y={H - 0.8 * (H - 20) - 4} textAnchor="end" fontSize={9} fill="currentColor" opacity={0.7}>80% cumulative</text>
              <text x={pad} y={H + 32} fontSize={9.5} fill="currentColor" opacity={0.7}>Bars: RPN, sorted. Line: cumulative % of total RPN ({total}).</text>
            </svg>
            <Verdict tone="info" title={`Start with ${top.id.toUpperCase()}: ${top.label} (RPN ${top.rpn})`}>
              RPN ranges 1 to 1,000. Rank, then also act on any failure mode with severity 9-10 even if its RPN is modest: a rare catastrophic failure can hide behind a low product. Re-score after the fix to show the drop. The Joint Commission requires one proactive risk assessment of a high-risk process at least every 18 months (NPG.02.03.01 EP 7, 2026). <Cite ids={['sa-ihi-qitoolkit', 'sa-tjc-npg']} />
            </Verdict>
          </>
        ) : (
          <>
            <label className="block text-sm"><span className="font-medium">Failure mode</span>
              <select value={sel} onChange={(e) => setSel(e.target.value)} className="mt-1 w-full rounded-lg border bg-background px-2 py-1.5 text-sm">
                {modes.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Segmented label="Severity" value={hs} onChange={setHs} options={SEV4} />
              <Segmented label="Probability" value={hp} onChange={setHp} options={PROB4} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[300px] text-center text-xs" aria-label="HFMEA hazard scoring matrix">
                <thead><tr><th className="p-1 text-left">Probability ↓ / Severity →</th>{SEV4.map((s) => <th key={s.v} className="p-1">{s.l} ({s.v})</th>)}</tr></thead>
                <tbody>
                  {[...PROB4].reverse().map((p) => (
                    <tr key={p.v}>
                      <th className="p-1 text-left font-medium">{p.l} ({p.v})</th>
                      {SEV4.map((s) => {
                        const v = Number(s.v) * Number(p.v);
                        const here = s.v === hs && p.v === hp;
                        return <td key={s.v} className={cn('p-1.5 font-semibold tabular-nums', here && 'ring-2 ring-primary')} style={{ background: v >= 8 ? 'hsl(0 70% 55% / .25)' : v >= 4 ? 'hsl(40 85% 55% / .2)' : 'hsl(150 60% 45% / .15)' }}>{v}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Toggle label="Single-point weakness" hint="Failure here alone causes system failure" on={spw} onChange={setSpw} />
              <Toggle label="Effective control in place" hint="A barrier that already stops it" on={ctrl} onChange={setCtrl} />
              <Toggle label="Obvious / readily detected" hint="So apparent no control is needed" on={obv} onChange={setObv} />
            </div>
            <ol className="flex flex-wrap gap-1 text-xs">{dec.path.map((p) => <li key={p} className="rounded-lg border border-primary bg-primary/10 px-2 py-1">{p}</li>)}</ol>
            <Verdict tone={dec.proceed ? 'warn' : 'ok'} title={dec.proceed ? `Hazard score ${score}: PROCEED to actions and outcome measures` : `Hazard score ${score}: STOP and document the rationale`}>
              VA HFMEA scores severity (1-4) × probability (1-4); a score of 8 or more, or a single-point weakness, moves the failure mode down the decision tree; an existing effective control or an obvious hazard stops it. <Cite ids={['sa-va-hfmea']} />
            </Verdict>
          </>
        )}
      </div>
    </Frame>
  );
}
