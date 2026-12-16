import { useMemo, useState } from 'react';
import { Check, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { Frame, Stat } from '../Frame';
import { Segmented, Toggle, Verdict } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { EXS, EX_LABEL, consentGaps, consentRequired, whichException, type ConsentItem, type Ex, type ExFacts, type Standard } from '@/lib/clinical/decisions';
import { Label, Presets, VariesBadge } from './ui';

const HUE = 265;

/* ───────────────────────── consent-elements */
const CORE: ConsentItem[] = [
  { id: 'dx', label: 'Diagnosis or reason for the procedure', core: true, material: true, customary: true, why: 'AMA Op. 2.1.1 lists the diagnosis (when known) first.' },
  { id: 'nature', label: 'Nature and purpose of the procedure', core: true, material: true, customary: true, why: 'The patient must know what is being authorized.' },
  { id: 'benefits', label: 'Expected benefits and likelihood of success', core: true, material: true, customary: true, why: 'Benefits of every option are part of the disclosure.' },
  { id: 'alts', label: 'Alternatives, including no treatment', core: true, material: true, customary: true, why: '"All options, including forgoing treatment" (AMA Op. 2.1.1).' },
  { id: 'who', label: 'Who will do what (residents, students, APPs)', core: true, material: true, customary: true, why: 'AMA Op. 9.2.1 and CMS (2024): disclose trainee roles before patients are incapacitated.' },
  { id: 'understand', label: 'Questions invited and understanding checked', core: true, material: true, customary: true, why: 'Consent requires understanding, not just delivery of information.' },
  { id: 'voluntary', label: 'Right to decline or withdraw', core: true, material: true, customary: true, why: 'Voluntariness: the patient may say no.' },
];
type ProcId = 'chole' | 'cea' | 'line';
const PROCS: { id: ProcId; label: string; setting: string; items: ConsentItem[] }[] = [
  {
    id: 'chole', label: 'Laparoscopic cholecystectomy', setting: 'Teaching hospital; a resident will close and a student will observe.',
    items: [
      { id: 'common', label: 'Common risks: pain, bleeding, wound infection', core: false, material: true, customary: true, why: 'Frequent risks are material and customarily disclosed.' },
      { id: 'bile', label: 'Bile duct injury (rare, serious)', core: false, material: true, customary: true, why: 'Rare but severe, life-changing harms are what a reasonable patient wants to know.' },
      { id: 'open', label: 'Possible conversion to open surgery', core: false, material: true, customary: true, why: 'Changes recovery substantially.' },
      { id: 'pelvic', label: 'No educational pelvic exam unless she agrees', core: false, material: true, customary: false, why: 'CMS (2024): educational intimate exams under anesthesia need specific permission. Under a professional standard, past custom was often silence; that custom is no defense now.' },
    ],
  },
  {
    id: 'cea', label: 'Carotid endarterectomy', setting: 'Community hospital; local surgeons rarely mention the stroke risk.',
    items: [
      { id: 'stroke', label: 'Peri-operative stroke risk (about 2% in this example)', core: false, material: true, customary: false, why: 'Canterbury: a risk is material if a reasonable person in the patient\'s position would find it significant. Local custom of silence satisfies only the professional standard.' },
      { id: 'nerve', label: 'Cranial nerve injury (hoarseness, tongue weakness)', core: false, material: true, customary: true, why: 'Usually disclosed; matters to patients who speak or sing for a living.' },
      { id: 'mi', label: 'Myocardial infarction and death', core: false, material: true, customary: true, why: 'Serious outcomes are material under either standard.' },
      { id: 'meds', label: 'Medical therapy alone as an alternative', core: false, material: true, customary: true, why: 'A real alternative with its own risks and benefits.' },
    ],
  },
  {
    id: 'line', label: 'Central venous catheter (ICU)', setting: 'An intern will place the line under supervision.',
    items: [
      { id: 'ptx', label: 'Pneumothorax', core: false, material: true, customary: true, why: 'A known, serious complication.' },
      { id: 'clabsi', label: 'Bloodstream infection', core: false, material: true, customary: true, why: 'Common enough to be material.' },
      { id: 'intern', label: 'That a trainee will place the line', core: false, material: true, customary: false, why: 'CMS (2024) lists placing invasive lines among important tasks the form should say trainees may perform; many places did not customarily say so.' },
      { id: 'brand', label: 'Catheter brand and lot number', core: false, material: false, customary: false, why: 'Not material to the decision under either standard.' },
    ],
  },
];

export function ConsentElements() {
  const [pid, setPid] = useState<ProcId>('cea');
  const [std, setStd] = useState<Standard>('patient');
  const [covered, setCovered] = useState<Set<string>>(new Set(['dx', 'nature', 'benefits', 'mi', 'nerve', 'common', 'ptx', 'clabsi']));
  const proc = PROCS.find((p) => p.id === pid)!;
  const items = useMemo(() => [...CORE, ...proc.items], [proc]);
  const gaps = consentGaps(items, covered, std);
  const other = consentGaps(items, covered, std === 'patient' ? 'professional' : 'patient');
  const need = consentRequired(items, std);
  const done = need - gaps.length;
  const toggle = (id: string) => { const n = new Set(covered); if (n.has(id)) n.delete(id); else n.add(id); setCovered(n); };
  const onlyHere = gaps.filter((g) => !other.find((o) => o.id === g.id));
  const pct = Math.round((done / need) * 100);
  return (
    <Frame id="consent-elements" title="Consent conversation checker" sub="Tick what the clinician covered; switch the legal standard and watch which omissions matter." src={['dc-ama-211', 'dc-canterbury', 'dc-spatz2016']}>
      <Presets items={PROCS} active={pid} onPick={(id) => setPid(id)} label="Procedure" />
      <p className="mt-2 text-sm text-muted-foreground">{proc.setting}</p>
      <div className="mt-3 grid min-w-0 gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0 rounded-xl border bg-background/50 p-3 shadow-inner">
          <div className="mb-2 flex items-center justify-between border-b pb-2">
            <span className="text-sm font-semibold uppercase tracking-wide">Consent discussion: {proc.label}</span>
            <span className={cn('rotate-[-6deg] rounded border-2 px-2 py-0.5 text-xs font-black uppercase', gaps.length ? 'border-rose-500 text-rose-600 dark:text-rose-400' : 'border-emerald-500 text-emerald-600 dark:text-emerald-400')}>{gaps.length ? 'Incomplete' : 'Adequate'}</span>
          </div>
          {[['Core elements', CORE], ['Risks and specifics', proc.items]].map(([title, list]) => (
            <div key={title as string} className="mb-2">
              <Label>{title as string}</Label>
              <div className="space-y-1">
                {(list as ConsentItem[]).map((i) => {
                  const on = covered.has(i.id);
                  const req = i.core || (std === 'patient' ? i.material : i.customary);
                  return (
                    <button key={i.id} type="button" aria-pressed={on} onClick={() => toggle(i.id)} className={cn('flex w-full items-start gap-2 rounded-lg border px-2 py-1.5 text-left text-sm transition', on ? 'border-primary/60 bg-primary/5' : !req ? 'opacity-60 hover:bg-muted' : 'hover:bg-muted')}>
                      <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border', on ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/40')}>{on && <Check className="h-3 w-3" />}</span>
                      <span className="min-w-0 flex-1">{i.label}</span>
                      {!i.core && <span className="shrink-0 text-[10px] font-semibold uppercase text-muted-foreground" title="Required under the reasonable-patient (P) and professional (Pr) standards">{i.material ? 'P' : '–'}/{i.customary ? 'Pr' : '–'}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="min-w-0 space-y-3">
          <Segmented<Standard> label="Disclosure standard" value={std} options={[{ v: 'patient', l: 'Reasonable patient' }, { v: 'professional', l: 'Professional' }]} onChange={setStd} />
          <p className="text-xs text-muted-foreground">{std === 'patient' ? 'Canterbury: what a reasonable person in the patient\'s position would find significant.' : 'What physicians customarily disclose in this community.'} About half of states use the reasonable-patient standard. <VariesBadge /></p>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Required covered" value={`${done}/${need}`} />
            <Stat label="Gaps" value={gaps.length} tone={gaps.length ? 'hsl(350 70% 52%)' : 'hsl(150 60% 40%)'} />
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Required elements covered">
            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: `hsl(${HUE} 70% 50%)` }} />
          </div>
          <div aria-live="polite" className="space-y-1.5">
            {gaps.length === 0 ? (
              <Verdict tone="ok" title="All required elements covered">Now document the discussion and the decision, and file any signed form (AMA Op. 2.1.1).</Verdict>
            ) : gaps.map((g) => (
              <div key={g.id} className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-2 text-sm">
                <b>{g.label}</b>{onlyHere.find((o) => o.id === g.id) && <span className="ml-1 rounded bg-amber-500/15 px-1 text-[10px] font-semibold uppercase text-amber-800 dark:text-amber-200">only under this standard</span>}
                <div className="text-xs text-muted-foreground">{g.why}</div>
              </div>
            ))}
          </div>
          <Cite ids={['dc-ama-921', 'dc-cms-qso2410']} />
        </div>
      </div>
    </Frame>
  );
}

/* ───────────────────────── consent-exceptions */
interface Scen { id: string; text: string; facts: ExFacts; tempting: Ex; why: string; trap: string; src: string[] }
const F = (p: Partial<ExFacts>): ExFacts => ({ capacity: true, emergency: false, surrogate: false, waiver: false, fearHarm: false, mandate: false, ...p });
const SCENS: Scen[] = [
  { id: 'mvc', text: 'Unconscious after a crash, hypotensive with a ruptured spleen; no ID, no family.', facts: F({ capacity: false, emergency: true }), tempting: 'surrogate', why: 'Urgent decision, patient cannot participate, no surrogate available: implied consent (AMA Op. 2.1.1).', trap: 'Looking for a surrogate wastes the minutes that matter; inform family afterward.', src: ['dc-ama-211'] },
  { id: 'waive', text: 'A capable man with new lymphoma says, "Don\'t give me the numbers. Tell my wife and do what you think is best."', facts: F({ waiver: true }), tempting: 'privilege', why: 'A capable patient may choose not to receive information or have it given to a designated person (AMA Op. 2.1.3).', trap: 'Therapeutic privilege is the physician\'s choice to withhold; here the patient chose.', src: ['dc-ama-213'] },
  { id: 'fear', text: 'An oncologist fears that a capable, mildly depressed patient will "give up" if told her prognosis.', facts: F({ fearHarm: true }), tempting: 'privilege', why: 'No exception applies: disclose, pacing the conversation and offering support. AMA Op. 2.1.3 calls withholding without the patient\'s knowledge or consent unacceptable outside emergencies.', trap: 'Fear of distress, or of refusal, does not justify therapeutic privilege.', src: ['dc-ama-213', 'dc-canterbury'] },
  { id: 'peg', text: 'An intubated stroke patient needs a decision about a feeding tube next week; his wife is at the bedside.', facts: F({ capacity: false, surrogate: true }), tempting: 'emergency', why: 'The patient lacks capacity and a surrogate is available, so the surrogate gives consent using substituted judgment (AMA Op. 2.1.2).', trap: 'Not urgent and a surrogate is present: the emergency exception does not apply.', src: ['dc-ama-212'] },
  { id: 'tb', text: 'A state health officer issues a lawful isolation order for a patient with active, infectious pulmonary TB.', facts: F({ mandate: true }), tempting: 'emergency', why: 'A legal public-health mandate (police power, Jacobson v. Massachusetts) is the basis, not the patient\'s consent.', trap: 'This is not about saving the patient in the moment; it is a legal order to protect others.', src: ['dc-jacobson1905'] },
  { id: 'jw', text: 'A capable Jehovah\'s Witness who is hemorrhaging refuses transfusion after full discussion.', facts: F({ emergency: true }), tempting: 'emergency', why: 'No exception: a capable adult\'s informed refusal binds even in an emergency (Fosmire v. Nicoleau).', trap: 'The emergency exception is for patients who cannot decide, not for overriding those who can.', src: ['dc-fosmire1990', 'dc-ama-211'] },
  { id: 'resp', text: 'A delirious patient in hypoxic respiratory failure needs intubation now; her daughter is 3 hours away and unreachable.', facts: F({ capacity: false, emergency: true, surrogate: false }), tempting: 'surrogate', why: 'Lacks capacity, urgent, surrogate not available in time: emergency exception; update the daughter when reached.', trap: 'A surrogate who cannot be reached in time is not "available".', src: ['dc-ama-211'] },
];
const EX_HUE: Record<Ex, number> = { none: 150, emergency: 0, waiver: 200, privilege: 30, surrogate: 265, mandate: 100 };

export function ConsentExceptions() {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<Ex | null>(null);
  const [score, setScore] = useState(0);
  const [f, setF] = useState<ExFacts>(F({ capacity: false, emergency: true }));
  const done = i >= SCENS.length;
  const sc = SCENS[Math.min(i, SCENS.length - 1)];
  const answer = whichException(sc.facts);
  const live = whichException(f);
  const choose = (e: Ex) => { if (pick) return; setPick(e); if (e === answer) setScore((s) => s + 1); };
  return (
    <Frame id="consent-exceptions" title="Exception finder" sub="Which exception to informed consent applies, and why the tempting one fails." src={['dc-ama-211', 'dc-ama-213', 'dc-jacobson1905']}>
      <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {done ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <div className="text-lg font-semibold">{score} / {SCENS.length} right</div>
              <Button variant="outline" onClick={() => { setI(0); setPick(null); setScore(0); }}><RotateCcw className="h-4 w-4" /> Again</Button>
            </div>
          ) : (
            <>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground"><span>Scenario {i + 1} of {SCENS.length}</span><span>{score} right</span></div>
              <div className="rounded-xl border-2 border-dashed p-3 font-medium">{sc.text}</div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {EXS.map((e) => {
                  const right = pick && e === answer;
                  const wrong = pick === e && e !== answer;
                  return (
                    <button key={e} type="button" disabled={!!pick} onClick={() => choose(e)}
                      className={cn('rounded-xl border p-2 text-left text-xs font-medium transition sm:text-sm', !pick && 'hover:shadow', right && 'ring-2 ring-emerald-500', wrong && 'ring-2 ring-rose-500')}
                      style={{ background: `hsl(${EX_HUE[e]} 70% 50% / .1)`, borderColor: `hsl(${EX_HUE[e]} 60% 50% / .45)` }}>{EX_LABEL[e]}</button>
                  );
                })}
              </div>
              {pick && (
                <div className="fade-in mt-3 space-y-2 rounded-xl bg-muted/60 p-3 text-sm" aria-live="polite">
                  <div className="flex items-start gap-1.5">{pick === answer ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" /> : <XCircle className="h-4 w-4 shrink-0 text-rose-500" />}<span><b>{EX_LABEL[answer]}.</b> {sc.why}</span></div>
                  <div><b>Why "{EX_LABEL[sc.tempting]}" fails:</b> {sc.trap}</div>
                  <Cite ids={sc.src} />
                  <div className="flex justify-end"><Button onClick={() => { setI(i + 1); setPick(null); }}>{i + 1 === SCENS.length ? 'Score' : 'Next'}</Button></div>
                </div>
              )}
            </>
          )}
        </div>
        <div className="min-w-0 space-y-2">
          <Label>Build a scenario</Label>
          <Toggle label="Patient has capacity" on={f.capacity} onChange={(v) => setF({ ...f, capacity: v })} />
          <Toggle label="Emergency: delay would cause serious harm" on={f.emergency} onChange={(v) => setF({ ...f, emergency: v })} />
          <Toggle label="Surrogate available in time" on={f.surrogate} onChange={(v) => setF({ ...f, surrogate: v })} />
          <Toggle label="Patient asked not to be told" on={f.waiver} onChange={(v) => setF({ ...f, waiver: v })} />
          <Toggle label="Physician fears the news will harm the patient" on={f.fearHarm} onChange={(v) => setF({ ...f, fearHarm: v })} />
          <Toggle label="A law compels the measure" on={f.mandate} onChange={(v) => setF({ ...f, mandate: v })} />
          <Verdict tone={live === 'none' ? 'info' : live === 'emergency' ? 'warn' : 'ok'} title={EX_LABEL[live]}>
            {live === 'mandate' && 'Law compels the measure; still explain it and respect the patient as far as the order allows.'}
            {live === 'emergency' && 'Treat now; inform the surrogate at the earliest opportunity and obtain consent for ongoing care.'}
            {live === 'surrogate' && (f.emergency ? 'A surrogate is reachable in time, so ask the surrogate rather than relying on implied consent.' : 'The surrogate decides by substituted judgment, then best interests.')}
            {live === 'waiver' && 'Honor the genuine wish not to know; offer the information later and give it to whomever the patient designates.'}
            {live === 'none' && (f.fearHarm ? 'Fear of harm is not an exception: therapeutic privilege is ethically unacceptable outside emergencies with an incapable patient (AMA Op. 2.1.3). Disclose with care, at the patient\'s pace.' : f.emergency ? 'A capable patient decides even in an emergency, including refusal.' : 'Get informed consent.')}
          </Verdict>
        </div>
      </div>
    </Frame>
  );
}
