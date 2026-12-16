import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Frame } from '../Frame';
import { Verdict } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { EVENT_LABEL, classifyEvent, justCulture, type EventCat, type EventFacts, type JcAnswers, type JcVerdict } from '@/lib/clinical/safetyA';
import { Presets, YesNo } from './shared';

/* ═════════════ Event classifier */
interface EventItem { text: string; facts: EventFacts; why: string; src: string[] }
const EVENTS: EventItem[] = [
  { text: 'A pharmacist sees a gentamicin order for a 6-kg infant written as 60 mg instead of 6 mg and calls the resident before dispensing.', facts: { reached: false, harm: 'none', error: true }, why: 'The error never reached the patient: a close call (near miss, good catch). Report it: it shows the same holes as a harmful event.', src: ['sa-tjc-ps2024', 'sa-psnet-glossary'] },
  { text: 'During a supply audit, two morphine concentrations are found stocked in the same automated-cabinet pocket. No patient has received either.', facts: { conditionOnly: true, reached: false, harm: 'none', error: false }, why: 'No event has happened: a circumstance that raises the probability of an adverse event is a hazardous (unsafe) condition.', src: ['sa-tjc-ps2024'] },
  { text: 'A NICU infant is fed another mother\'s expressed breast milk. Screening of the donor mother is negative and the infant has no harm.', facts: { reached: true, harm: 'none', error: true }, why: 'The error reached the patient but caused no harm: a no-harm event. It still needs disclosure and analysis.', src: ['sa-psnet-glossary', 'sa-tjc-ps2024'] },
  { text: 'A 3-year-old with no known allergies gets a correctly dosed course of amoxicillin for otitis media and develops a hive-like rash that resolves after stopping the drug.', facts: { reached: true, harm: 'temporary', error: false }, why: 'Injury caused by medical care with no error: an adverse event that was not preventable (an adverse drug reaction).', src: ['sa-psnet-glossary'] },
  { text: 'An adolescent with a charted cefazolin anaphylaxis allergy receives cefazolin before surgery, gets hives and wheeze, is treated with epinephrine and recovers fully the same day.', facts: { reached: true, harm: 'temporary', error: true }, why: 'Harm caused by care plus an error (the allergy was documented): a preventable adverse event. Temporary harm not needing continuous monitoring keeps it below the sentinel threshold.', src: ['sa-psnet-glossary', 'sa-tjc-se'] },
  { text: 'A myringotomy tube is placed in the left ear; the consent and site marking said right. The child has no lasting harm and the right ear is done the same day.', facts: { reached: true, harm: 'temporary', error: true, regardlessOfHarm: true }, why: 'Wrong-site surgery is a sentinel event regardless of harm on the TJC list.', src: ['sa-tjc-se'] },
  { text: 'A chest film the day after central-line placement shows a retained guidewire, removed by interventional radiology without complication.', facts: { reached: true, harm: 'temporary', error: true, regardlessOfHarm: true }, why: 'Unintended retention of a foreign object is a sentinel event regardless of harm.', src: ['sa-tjc-se'] },
  { text: 'An insulin infusion runs at 10 times the ordered rate; the child has a hypoglycemic seizure and is moved to the PICU for continuous monitoring, then recovers fully.', facts: { reached: true, harm: 'severe', error: true }, why: 'Severe harm (life-threatening, needing continuous monitoring) counts regardless of duration: sentinel event, even with full recovery.', src: ['sa-tjc-se'] },
  { text: 'A breastfed newborn misses the 48-hour follow-up visit and returns on day 6 with total bilirubin 32 mg/dL.', facts: { reached: true, harm: 'severe', error: true, regardlessOfHarm: true }, why: 'Severe neonatal hyperbilirubinemia (bilirubin above 30 mg/dL) is on the TJC sentinel list regardless of harm.', src: ['sa-tjc-se'] },
  { text: 'A nurse scans a wristband and the barcode system stops the dose: it was the roommate\'s vancomycin.', facts: { reached: false, harm: 'none', error: true }, why: 'A defense caught the error before administration: near miss. Track these; the scanner was the last slice.', src: ['sa-tjc-ps2024'] },
  { text: 'A 15-year-old post-op patient flagged high fall risk falls walking to the bathroom; the bed alarm was off and the fall bundle not applied. A scalp laceration needs 3 staples.', facts: { reached: true, harm: 'temporary', error: true }, why: 'Harm from care with a process failure (bundle not applied): a preventable adverse event. Minor, temporary harm is below the sentinel threshold.', src: ['sa-psnet-glossary', 'sa-tjc-se'] },
  { text: 'A 16-year-old dies by suicide 5 days after discharge from the emergency department.', facts: { reached: true, harm: 'death', error: false, regardlessOfHarm: true }, why: 'Suicide within 7 days of discharge from inpatient or ED care is a sentinel event, whether or not an error is found.', src: ['sa-tjc-se'] },
  { text: 'A one-time acetaminophen dose of 20 mg/kg is given instead of the ordered 15 mg/kg. Labs and exam stay normal.', facts: { reached: true, harm: 'none', error: true }, why: 'Wrong dose reached the child; no harm resulted: a no-harm event.', src: ['sa-psnet-glossary'] },
  { text: 'A child with a central line develops a bloodstream infection; the audit shows the insertion and maintenance bundle was skipped twice; the child needs 10 days of IV antibiotics and recovers.', facts: { reached: true, harm: 'temporary', error: true }, why: 'Harm caused by care with an omission (bundle not followed): preventable adverse event; temporary harm without continuous monitoring is not sentinel.', src: ['sa-psnet-glossary'] },
];
const CHOICES: EventCat[] = ['hazardous-condition', 'near-miss', 'no-harm', 'adverse', 'preventable-adverse', 'sentinel'];
const CAT_HUE: Record<EventCat, number> = { 'hazardous-condition': 260, 'near-miss': 200, 'no-harm': 170, adverse: 40, 'preventable-adverse': 20, sentinel: 0 };

export function EventClassifier() {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<EventCat | null>(null);
  const [score, setScore] = useState(0);
  const done = i >= EVENTS.length;
  const ev = EVENTS[Math.min(i, EVENTS.length - 1)];
  const answer = classifyEvent(ev.facts);
  const f = ev.facts;
  // decision path for the flow strip
  const steps = [
    { q: 'Did an event happen?', a: f.conditionOnly ? 'No, a condition' : 'Yes', stop: !!f.conditionOnly },
    { q: 'Reached the patient?', a: f.reached ? 'Yes' : 'No', stop: !f.conditionOnly && !f.reached },
    { q: 'On the regardless-of-harm list?', a: f.regardlessOfHarm ? 'Yes' : 'No', stop: !!f.regardlessOfHarm },
    { q: 'Harm?', a: f.harm === 'none' ? 'None' : f.harm, stop: f.harm === 'none' || f.harm === 'severe' || f.harm === 'permanent' || f.harm === 'death' },
    { q: 'Error involved?', a: f.error ? 'Yes' : 'No', stop: true },
  ];
  let stopAt = steps.findIndex((s) => s.stop);
  if (stopAt < 0) stopAt = steps.length - 1;
  return (
    <Frame id="event-classifier" title="Event classifier" sub="Sort each event with the Joint Commission and AHRQ definitions. The engine shows the decision path it used." src={['sa-tjc-se', 'sa-tjc-ps2024', 'sa-psnet-glossary']}>
      {done ? (
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <div className="text-lg font-semibold">{score} / {EVENTS.length} classified right</div>
          <p className="max-w-md text-sm text-muted-foreground">Remember the order: event or condition → reached? → regardless-of-harm list → severity → error. Every sentinel event is also an adverse event.</p>
          <Button variant="outline" onClick={() => { setI(0); setPick(null); setScore(0); }}><RotateCcw className="h-4 w-4" /> Again</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground"><span>Event {i + 1} of {EVENTS.length}</span><span>{score} right</span></div>
          <div className="rounded-xl border-2 border-dashed p-3 text-sm font-medium">{ev.text}</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CHOICES.map((c) => {
              const right = pick && c === answer;
              const wrong = pick === c && c !== answer;
              return (
                <button key={c} type="button" disabled={!!pick} onClick={() => { setPick(c); if (c === answer) setScore((s) => s + 1); }}
                  className={cn('rounded-xl border p-2 text-left text-sm font-semibold transition', !pick && 'hover:shadow', right && 'ring-2 ring-emerald-500', wrong && 'ring-2 ring-rose-500 opacity-80')}
                  style={{ background: `hsl(${CAT_HUE[c]} 70% 50% / .1)`, borderColor: `hsl(${CAT_HUE[c]} 60% 50% / .45)` }}>
                  {EVENT_LABEL[c]}{right && ' ✓'}{wrong && ' ✗'}
                </button>
              );
            })}
          </div>
          {pick && (
            <div className="fade-in space-y-2" aria-live="polite">
              <ol className="flex flex-wrap items-center gap-1 text-xs">
                {steps.map((s, k) => (
                  <li key={s.q} className={cn('rounded-lg border px-2 py-1', k <= stopAt ? 'border-primary bg-primary/10' : 'opacity-40')}>
                    <span className="text-muted-foreground">{s.q}</span> <b>{k <= stopAt ? s.a : '—'}</b>
                  </li>
                ))}
                <li className="rounded-lg px-2 py-1 font-semibold" style={{ background: `hsl(${CAT_HUE[answer]} 70% 50% / .18)` }}>→ {EVENT_LABEL[answer]}</li>
              </ol>
              <Verdict tone={pick === answer ? 'ok' : 'warn'} title={pick === answer ? 'Right' : `It is a ${EVENT_LABEL[answer].toLowerCase()}`}>
                {ev.why} <Cite ids={ev.src} />
              </Verdict>
              <div className="flex justify-end"><Button onClick={() => { setI(i + 1); setPick(null); }}>{i + 1 === EVENTS.length ? 'Score' : 'Next event'}</Button></div>
            </div>
          )}
        </div>
      )}
    </Frame>
  );
}

/* ═════════════ Just culture walker */
const BLANK: JcAnswers = { intendedHarm: false, impaired: false, impairedKnowingly: false, knowinglyDeparted: false, consciousDisregard: false, peersSame: true };
const JC_PRESETS: { label: string; v: { a: JcAnswers; story: string } }[] = [
  { label: 'Wrong-dose slip', v: { story: 'A resident types 5 mg instead of 0.5 mg of morphine while being paged twice; no shortcut, no rule broken knowingly.', a: { ...BLANK } } },
  { label: 'Skipped barcode scan', v: { story: 'A nurse gives a dose without scanning because the scanner on that unit fails half the time; most nurses on nights do the same and believe it is safe.', a: { ...BLANK, knowinglyDeparted: true, consciousDisregard: false, peersSame: true } } },
  { label: 'Intoxicated surgeon', v: { story: 'A surgeon operates after drinking heavily at a party, knowing they are on call.', a: { ...BLANK, impaired: true, impairedKnowingly: true } } },
  { label: 'Refuses time-out', v: { story: 'An attending refuses the surgical time-out because "I know which side it is"; the team objects and is overruled. No harm results.', a: { ...BLANK, knowinglyDeparted: true, consciousDisregard: true, peersSame: false } } },
  { label: 'Hypoglycemic nurse', v: { story: 'A nurse with new-onset diabetes becomes confused from hypoglycemia and hangs the wrong bag.', a: { ...BLANK, impaired: true, impairedKnowingly: false } } },
  { label: 'New grad, unfamiliar pump', v: { story: 'A newly hired nurse, never trained on the new pump model, programs mL/h as mg/h; experienced peers would not have made this error.', a: { ...BLANK, peersSame: false } } },
];
const V_INFO: Record<JcVerdict, { label: string; act: string; hue: number }> = {
  'human-error': { label: 'Human error', act: 'Console', hue: 150 },
  'at-risk': { label: 'At-risk behavior', act: 'Coach', hue: 45 },
  reckless: { label: 'Reckless behavior', act: 'Remedial / disciplinary action', hue: 0 },
  health: { label: 'Health problem', act: 'Support, occupational health', hue: 210 },
  malicious: { label: 'Intentional harm', act: 'Refer outside the learning system', hue: 300 },
};

export function JustCulture() {
  const [a, setA] = useState<JcAnswers>(JC_PRESETS[1].v.a);
  const [story, setStory] = useState(JC_PRESETS[1].v.story);
  const r = useMemo(() => justCulture(a), [a]);
  const set = (k: keyof JcAnswers) => (v: boolean) => { setA((x) => ({ ...x, [k]: v })); setStory(''); };
  const reached = new Set(r.steps.map((s) => s.test));
  const info = V_INFO[r.verdict];
  // flowchart nodes
  const nodes = [
    { t: 'Deliberate harm test', q: 'Intended harm?' },
    { t: 'Health test', q: 'Impaired?' },
    { t: 'Foresight test', q: 'Knowingly broke a workable rule?' },
    { t: 'Risk perception', q: 'Saw the risk, took it anyway?' },
    { t: 'Substitution test', q: 'Would peers do the same?' },
  ];
  const triad: JcVerdict[] = ['human-error', 'at-risk', 'reckless'];
  return (
    <Frame id="just-culture" title="Just culture: Incident Decision Tree" sub="Judge the behavior, not the outcome. Walk the tests in order (deliberate harm, health, foresight, substitution) and see Marx's console / coach / sanction." src={['sa-ismp-justculture', 'sa-hse-justculture', 'sa-nhse-beingfair']}>
      <div className="space-y-3">
        <Presets items={JC_PRESETS} onPick={(p) => { setA(p.a); setStory(p.story); }} />
        {story && <p className="rounded-xl bg-muted/60 p-3 text-sm">{story}</p>}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="space-y-2">
            <YesNo label="1. Did the person intend harm?" value={a.intendedHarm} onChange={set('intendedHarm')} />
            <YesNo label="2. Was the person impaired (illness, drugs, alcohol)?" value={a.impaired} onChange={set('impaired')} disabled={!reached.has('Health test')} />
            <YesNo label="2b. Knowingly worked impaired by alcohol or drugs?" value={a.impairedKnowingly} onChange={set('impairedKnowingly')} disabled={!a.impaired || !reached.has('Health test')} />
            <YesNo label="3. Knowingly departed from a workable rule in routine use?" value={a.knowinglyDeparted} onChange={set('knowinglyDeparted')} disabled={!reached.has('Foresight test')} hint="A rule nobody can follow, or nobody follows, fails this test: that is a system problem." />
            <YesNo label="3b. Recognized a substantial, unjustifiable risk and took it?" value={a.consciousDisregard} onChange={set('consciousDisregard')} disabled={!reached.has('Risk perception')} />
            <YesNo label="4. Substitution: would 3 comparable peers likely do the same?" value={a.peersSame} onChange={set('peersSame')} disabled={!reached.has('Substitution test')} />
          </div>
          <div className="min-w-0">
            <svg viewBox="0 0 320 300" className="h-auto w-full" role="img" aria-label={`Decision path ending in ${info.label}`}>
              {nodes.map((n, k) => {
                const on = reached.has(n.t);
                const step = r.steps.find((s) => s.test === n.t);
                const y = 10 + k * 52;
                return (
                  <g key={n.t}>
                    {k > 0 && <line x1={110} y1={y - 12} x2={110} y2={y} stroke={on ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))'} strokeOpacity={on ? 1 : 0.3} strokeWidth={on ? 3 : 1.5} />}
                    <rect x={10} y={y} width={200} height={40} rx={8} fill={on ? 'hsl(var(--primary) / .15)' : 'hsl(var(--muted))'} stroke={on ? 'hsl(var(--primary))' : 'transparent'} strokeWidth={1.5} opacity={on ? 1 : 0.5} />
                    <text x={20} y={y + 16} fontSize={10.5} fontWeight={700} fill="currentColor">{n.t}</text>
                    <text x={20} y={y + 31} fontSize={10} fill="currentColor" opacity={0.75}>{n.q}</text>
                    {step && <text x={202} y={y + 25} textAnchor="end" fontSize={11} fontWeight={700} fill="currentColor">{step.answer ? 'Yes' : 'No'}</text>}
                  </g>
                );
              })}
              <g>
                <rect x={222} y={100} width={92} height={96} rx={10} fill={`hsl(${info.hue} 70% 50% / .2)`} stroke={`hsl(${info.hue} 65% 45%)`} strokeWidth={2} />
                <text x={268} y={132} textAnchor="middle" fontSize={11} fontWeight={700} fill="currentColor">{info.label.split(' ')[0]}</text>
                <text x={268} y={146} textAnchor="middle" fontSize={11} fontWeight={700} fill="currentColor">{info.label.split(' ').slice(1).join(' ')}</text>
                <text x={268} y={172} textAnchor="middle" fontSize={10} fill="currentColor">→ {info.act.split(' ')[0]}</text>
                <line x1={210} y1={10 + (r.steps.length - 1) * 52 + 20} x2={222} y2={148} stroke={`hsl(${info.hue} 65% 45%)`} strokeWidth={2.5} />
              </g>
            </svg>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1 text-center text-xs" aria-hidden>
          {triad.map((t) => (
            <div key={t} className={cn('rounded-lg border p-2', r.verdict === t ? 'ring-2' : 'opacity-50')} style={{ background: `hsl(${V_INFO[t].hue} 70% 50% / .12)`, borderColor: `hsl(${V_INFO[t].hue} 60% 50% / .4)` }}>
              <div className="font-semibold">{V_INFO[t].label}</div>
              <div>{V_INFO[t].act}</div>
            </div>
          ))}
        </div>
        <Verdict tone={r.verdict === 'reckless' || r.verdict === 'malicious' ? 'stop' : r.verdict === 'at-risk' ? 'warn' : 'ok'} title={`${info.label}: ${info.act.toLowerCase()}`}>
          {r.response}{r.systemFlag && ' Feed the system findings into the RCA: the fix belongs to the organization, not only the person.'} <Cite ids={['sa-ismp-justculture', 'sa-hse-justculture']} />
        </Verdict>
        <p className="text-xs text-muted-foreground">Order of tests here follows the classic Incident Decision Tree (adapted in the HSE/NHS just culture guides). NHS England&apos;s 2025 &quot;Being fair&quot; tool asks the substitution and foresight questions first and continues only if concerns of recklessness remain after the systems review. <Cite ids={['sa-nhse-beingfair']} /> Blameworthy acts (criminal acts, patient abuse, provider substance abuse) are routed to HR, not the RCA2 team. <Cite ids={['sa-rca2']} /></p>
      </div>
    </Frame>
  );
}
