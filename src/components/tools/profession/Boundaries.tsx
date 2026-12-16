import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Verdict } from '@/components/ui/Controls';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { FIX, fixScore, type FixMethod } from '@/lib/clinical/profession';
import { Frame, Stat } from '../Frame';
import { Tree, type TreeNode } from '../Kit';
import { Pill, Presets } from './ui';

/* ═════════════ Boundary triage ═════════════ */
type Bucket = 'ok' | 'caution' | 'never';
const BUCKETS: { id: Bucket; label: string; tone: 'ok' | 'warn' | 'stop' }[] = [
  { id: 'ok', label: 'Acceptable', tone: 'ok' },
  { id: 'caution', label: 'Caution: conditions apply', tone: 'warn' },
  { id: 'never', label: 'Never', tone: 'stop' },
];
const BEHAVIORS: { text: string; b: Bucket; why: string; src: string[] }[] = [
  { text: 'Asking a current patient on a date', b: 'never', why: 'Romantic interaction concurrent with the patient relationship is unethical; end the professional relationship first (Op. 9.1.1).', src: ['pr-ama-911'] },
  { text: 'Dating a former patient seen once for a sprain three years ago', b: 'caution', why: 'Not banned outright. It is unethical if you use trust, knowledge, emotions or influence from the care; brief, remote, non-intimate care weighs toward acceptable (Op. 9.1.1).', src: ['pr-ama-911'] },
  { text: 'Dating the single parent of a child you are treating for leukemia', b: 'never', why: 'A parent who makes treatment decisions is a key third party; avoid romance while you care for the child (Op. 9.1.2).', src: ['pr-ama-912'] },
  { text: 'Accepting homemade cookies at the holidays', b: 'ok', why: 'A modest gift of gratitude is fine and can strengthen the relationship (Op. 1.2.8).', src: ['pr-ama-128'] },
  { text: 'Accepting a $5,000 check from a patient on a fixed pension', b: 'never', why: 'Disproportionately large for the patient\'s means; decline warmly and suggest a charitable gift (Op. 1.2.8).', src: ['pr-ama-128'] },
  { text: 'Accepting a bequest that would leave the patient\'s family in hardship', b: 'never', why: 'Op. 1.2.8 says to decline a bequest that would cause the family emotional or financial hardship.', src: ['pr-ama-128'] },
  { text: 'Treating your own child\'s ear infection on a remote camping trip', b: 'caution', why: 'Allowed in isolated settings with no other qualified physician, until one is available; then document and tell the pediatrician (Op. 1.2.1).', src: ['pr-ama-121'] },
  { text: 'Writing oxycodone refills for your spouse', b: 'never', why: 'Neither an emergency nor a short-term minor problem; send them to their own physician (Op. 1.2.1).', src: ['pr-ama-121'] },
  { text: 'Accepting a current patient\'s friend request on your personal account', b: 'caution', why: 'Op. 2.3.2 asks you to keep the same boundaries online as in person; many institutions advise separating personal and professional accounts.', src: ['pr-ama-232'] },
  { text: 'Posting a "de-identified" case photo that shows a distinctive tattoo', b: 'never', why: 'Identifiable patient information needs consent (Op. 2.3.2) and is a HIPAA disclosure.', src: ['pr-ama-232'] },
  { text: 'Getting a chaperone because the patient asked for one', b: 'ok', why: 'Always honor a patient\'s request for a chaperone (Op. 1.2.4).', src: ['pr-ama-124'] },
  { text: 'Using the patient\'s friend in the room as the chaperone', b: 'caution', why: 'Use an authorized team member; generally have one even when a companion is present (Op. 1.2.4).', src: ['pr-ama-124'] },
  { text: 'Declining a procedure on conscience after telling patients in advance and referring', b: 'ok', why: 'Op. 1.1.7: disclose in advance, inform of all options, refer, and give emergency care.', src: ['pr-ama-117'] },
  { text: 'Ending care for a patient who threatened staff, with notice and help transferring records', b: 'ok', why: 'Withdrawal is allowed with notice long enough to find another physician and help with transfer (Op. 1.1.5).', src: ['pr-ama-115'] },
  { text: 'Dropping a patient mid-chemotherapy, without notice, after a complaint', b: 'never', why: 'Abandonment: no notice, no transfer, and in the middle of active treatment (Op. 1.1.5).', src: ['pr-ama-115'] },
  { text: 'A student introduced to the patient as "the doctor"', b: 'never', why: 'Patients must know each caregiver\'s identity and training status and may decline student involvement (Op. 9.2.1).', src: ['pr-ama-921'] },
  { text: 'Staying quiet about a colleague who smells of alcohol before a case', b: 'never', why: 'Protect patients first: remove the colleague from care and involve the clinical authority (Op. 9.3.2, 9.4.2).', src: ['pr-ama-932', 'pr-ama-942'] },
];

export function BoundaryTriage() {
  const [picks, setPicks] = useState<Record<number, Bucket>>({});
  const done = Object.keys(picks).length;
  const right = Object.entries(picks).filter(([i, b]) => BEHAVIORS[Number(i)].b === b).length;
  return (
    <Frame id="boundary-triage" title="Boundary triage" sub="Sort each behavior: acceptable, acceptable only under conditions, or never." src={['pr-ama-911', 'pr-ama-912', 'pr-ama-121', 'pr-ama-128', 'pr-ama-232', 'pr-ama-124', 'pr-ama-117', 'pr-ama-115', 'pr-ama-921', 'pr-ama-932']}>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Stat label="Sorted" value={`${done}/${BEHAVIORS.length}`} />
        <Stat label="Correct" value={right} tone="hsl(150 60% 38%)" />
        <Stat label="Missed" value={done - right} tone={done - right ? 'hsl(350 70% 50%)' : undefined} />
      </div>
      <ul className="space-y-2">
        {BEHAVIORS.map((it, i) => {
          const p = picks[i];
          const ok = p === it.b;
          return (
            <li key={it.text} className={cn('rounded-xl border p-2.5', p && (ok ? 'border-emerald-500/50' : 'border-rose-500/50 animate-[shake_.3s]'))}>
              <div className="text-sm font-medium">{it.text}</div>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`Sort: ${it.text}`}>
                {BUCKETS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!!p}
                    aria-pressed={p === b.id}
                    onClick={() => setPicks({ ...picks, [i]: b.id })}
                    className={cn('rounded-full border px-3 py-1 text-xs font-medium transition disabled:cursor-default',
                      p === b.id ? 'border-primary bg-primary/10' : 'hover:bg-muted', p && b.id === it.b && 'ring-2 ring-emerald-500/60')}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
              {p && (
                <div className="fade-in mt-2 flex gap-2 text-sm" aria-live="polite">
                  {ok ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />}
                  <span>
                    <Pill tone={BUCKETS.find((b) => b.id === it.b)!.tone}>{BUCKETS.find((b) => b.id === it.b)!.label}</Pill>{' '}
                    {it.why} <Cite ids={it.src} />
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {done > 0 && <div className="mt-3"><Button variant="outline" onClick={() => setPicks({})}><RotateCcw className="h-4 w-4" /> Reset</Button></div>}
    </Frame>
  );
}

/* ═════════════ Impaired colleague pathway ═════════════ */
const NOT = 'Do not: cover for them, quietly fix their work, confront them in public, gossip, or send a malicious or unverified report.';
const NODES: Record<string, TreeNode> = {
  start: {
    q: 'What are you seeing?',
    options: [
      { label: 'Signs of impairment right now (alcohol smell, slurred speech, unsteady, confused)', next: 'now' },
      { label: 'A pattern of errors or unsafe care, without an emergency today', next: 'pattern' },
      { label: 'A colleague confides depression, burnout or substance use; care so far is safe', result: { tone: 'info', title: 'Support, confidentially', body: <>Listen, encourage care with their own physician or the state physician health program, and help with coverage if they need time off. Many conditions are compatible with practice after treatment or accommodation. If they later cannot practice safely and will not step back, the duty to protect patients comes first. {NOT}</>, src: ['pr-ama-932'] } },
      { label: 'Yelling at nurses, throwing instruments, demeaning staff', result: { tone: 'warn', title: 'Report through the disruptive-behavior policy', body: <>Conduct that may harm patient care or teamwork is disruptive behavior. Report the specific events through the medical staff channel; the policy should verify reports, give the physician notice and a chance to respond, monitor improvement, and reserve suspension as a last resort. Good-faith criticism aimed at better care is not disruptive. {NOT}</>, src: ['pr-ama-944'] } },
    ],
  },
  now: {
    q: 'Is the colleague caring for patients now or about to?',
    options: [
      { label: 'Yes: scrubbing, on shift, about to see patients', result: { tone: 'stop', title: 'Remove them from patient care now', body: <>Stop the case or the shift through someone with authority (charge nurse, OR director, chief or on-call supervisor), arrange coverage, and make sure they do not drive. Then report through institutional channels or the physician health program. A licensing-board report may follow, but it does not protect the patient in front of you. {NOT}</>, src: ['pr-ama-932', 'pr-ama-942'] } },
      { label: 'No: off duty', next: 'offduty' },
    ],
  },
  offduty: {
    q: 'Are they scheduled to work in the next several hours?',
    options: [
      { label: 'Yes', result: { tone: 'warn', title: 'Tell the supervisor so coverage is arranged', body: <>Patients scheduled with them are at foreseeable risk; notify the chief or on-call supervisor tonight. Express concern to the colleague privately and offer help. {NOT}</>, src: ['pr-ama-932'] } },
      { label: 'No', result: { tone: 'info', title: 'Express concern privately and offer help', body: <>No patient is at risk tonight. Talk with them privately, with respect and compassion, and point to the physician health program. If you see impairment on duty, act as above. {NOT}</>, src: ['pr-ama-932'] } },
    ],
  },
  pattern: {
    q: 'Where does it stand?',
    options: [
      { label: 'Not raised yet, and talking to them is safe', result: { tone: 'info', title: 'Talk privately, document what you saw', body: <>Raise specific, factual observations with the colleague. Write down dates and events. If problems continue or patients are harmed, go to the clinical authority. {NOT}</>, src: ['pr-ama-932', 'pr-ama-942'] } },
      { label: 'Already raised; problems continue', result: { tone: 'warn', title: 'Report to the clinical authority', body: <>Report to the hospital peer review body or department chief (or the medical society if the physician has no privileges). That is the first step under Op. 9.4.2. Reports must be truthful. {NOT}</>, src: ['pr-ama-942'] } },
      { label: 'Immediate threat, a licensing violation, or no change after reporting', result: { tone: 'stop', title: 'Report to the state licensing board', body: <>Op. 9.4.2: report directly to the licensing board when the conduct poses an immediate threat to patients or violates licensing provisions, and to a higher authority if it continues after the first report. State mandatory-reporting duties vary. If the hospital restricts privileges for more than 30 days, the hospital reports to the NPDB. {NOT}</>, src: ['pr-ama-942', 'pr-npdb-priv'] } },
    ],
  },
};

export function ImpairedColleague() {
  return <Tree id="impaired-colleague" title="Colleague who may not be safe" sub="Walk the pathway: patient safety first, then the right reporting channel." src={['pr-ama-932', 'pr-ama-942', 'pr-ama-944']} start="start" nodes={NODES} />;
}

/* ═════════════ Chart correction (EHR demo) ═════════════ */
interface Scen { label: string; note: string; wrong: string; right: string; best: FixMethod; context: string }
const SCENS: Scen[] = [
  { label: 'Wrong allergy', note: 'Admission H&P, 05/12 22:14, Dr. N. Osei', wrong: 'Allergies: NKDA', right: 'Allergies: amoxicillin (hives, 2021)', best: 'addendum', context: 'Today, 05/13 09:40, the mother tells you about amoxicillin hives. No penicillin was given.' },
  { label: 'Late reassessment', note: 'Progress note, 05/13 (no 16:00 entry)', wrong: '(no documentation of the 16:00 reassessment)', right: '16:00 reassessment: RR 28, SpO2 93% RA, albuterol given, improved', best: 'late', context: 'You examined the patient at 16:00 but were called to a rapid response. It is now 21:10.' },
  { label: 'Copy-forward exam', note: 'Progress note, 05/14 07:30', wrong: 'Lungs: clear bilaterally (copied from 05/12)', right: 'Lungs: crackles at right base', best: 'addendum', context: 'You signed a note whose exam was copied forward; your actual exam found crackles. You notice at 11:00.' },
  { label: '"Fix the timeline"', note: 'MAR-linked note, 05/14 02:00 dose', wrong: 'Ceftriaxone given 05:40 (due 02:00)', right: 'Ceftriaxone given 05:40; 02:00 dose delayed (pharmacy); team aware', best: 'addendum', context: 'After the patient develops a rash, a senior asks you to change the note so the dose looks on time.' },
];

function audit(s: Scen, m: FixMethod): { t: string; act: string }[] {
  const now = s.best === 'late' ? '05/13 21:10' : '05/14 11:02';
  const base = [{ t: s.note.match(/\d\d\/\d\d \d\d:\d\d/)?.[0] ?? '05/13 08:00', act: 'Note created and signed' }];
  switch (m) {
    case 'delete': return [...base, { t: now, act: 'DELETE: text removed. Original kept in the audit log, flagged as a deletion with no reason.' }];
    case 'overwrite': return [...base, { t: now, act: 'EDIT: signed text replaced. Prior version kept in the audit log; no reason, no label.' }];
    case 'backdate': return [...base, { t: now, act: 'NEW NOTE with service time set earlier than creation time; the gap is visible in metadata.' }];
    case 'silent-copy': return [...base, { t: now, act: 'NEW NOTE copied from prior note and edited; no statement of what changed or why.' }];
    case 'addendum': return [...base, { t: now, act: 'ADDENDUM signed: states the error, the correct fact and the reason. Original unchanged.' }];
    case 'late': return [...base, { t: now, act: 'LATE ENTRY signed: labeled late, written now, describes care at the earlier time.' }];
  }
}

export function ChartCorrection() {
  const [si, setSi] = useState(0);
  const [m, setM] = useState<FixMethod | null>(null);
  const s = SCENS[si];
  const score = m ? fixScore(m) : 0;
  const f = m ? FIX[m] : null;
  const tone = !m ? 'info' : score === 4 ? (m === s.best ? 'ok' : 'warn') : 'stop';
  const crit: [string, boolean | undefined][] = [['Original stays readable', f?.keepsOriginal], ['Dated when written', f?.datedNow], ['Reason stated', f?.reason], ['Labeled as correction or late entry', f?.labeled]];
  return (
    <Frame id="chart-correction" title="Chart correction" sub="Pick how to fix the record, then read what the audit trail shows." src={['pr-cms-pim', 'pr-onc-faq']}>
      <Presets items={SCENS.map((x) => ({ label: x.label, v: x }))} active={si} onPick={(_, i) => { setSi(i); setM(null); }} label="Scenario" />
      <p className="mt-3 text-sm">{s.context}</p>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border bg-card font-mono text-xs">
          <div className="border-b bg-muted/60 px-3 py-1.5 font-sans font-medium">{s.note}</div>
          <div className="space-y-1 p-3">
            <div className={cn(m && !f?.keepsOriginal && 'text-muted-foreground')}>
              {m === 'delete' ? <span className="italic">[line removed]</span> : m === 'overwrite' ? s.right : <span className={cn(f?.labeled && 'line-through decoration-rose-500')}>{s.wrong}</span>}
            </div>
            {m === 'backdate' && <div className="rounded bg-amber-500/10 p-1.5">New note (service time set to the original time): {s.right}</div>}
            {m === 'silent-copy' && <div className="rounded bg-amber-500/10 p-1.5">New note (copied, edited): {s.right}</div>}
            {(m === 'addendum' || m === 'late') && (
              <div className="rounded bg-emerald-500/10 p-1.5">
                {m === 'late' ? 'LATE ENTRY' : 'ADDENDUM'} written {s.best === 'late' ? '05/13 21:10' : '05/14 11:02'} by the author: {m === 'late' ? `care at 16:00 — ${s.right}` : `correction — ${s.right}. Prior entry was in error.`}
              </div>
            )}
          </div>
        </div>
        <div className="min-w-0">
          <div className="mb-1 text-sm font-medium">Choose a fix</div>
          <div className="grid gap-1.5" role="radiogroup" aria-label="Correction method">
            {(Object.keys(FIX) as FixMethod[]).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={m === k} onClick={() => setM(k)} className={cn('rounded-lg border px-2.5 py-1.5 text-left text-sm transition', m === k ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>{FIX[k].label}</button>
            ))}
          </div>
        </div>
      </div>
      {m && (
        <div className="fade-in mt-3 space-y-3">
          <div>
            <div className="mb-1 text-sm font-medium">Audit trail</div>
            <table className="w-full text-left text-xs">
              <tbody>{audit(s, m).map((r) => <tr key={r.t + r.act} className="border-t"><td className="py-1 pr-2 align-top font-mono tabular-nums">{r.t}</td><td className="py-1">{r.act}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {crit.map(([l, v]) => <div key={l} className={cn('rounded-lg px-2 py-1.5 text-xs', v ? 'bg-emerald-500/10' : 'bg-rose-500/10')}>{v ? '✓' : '✗'} {l}</div>)}
          </div>
          <Verdict tone={tone} title={`Integrity ${score}/4${tone === 'ok' ? ': right fix' : tone === 'warn' ? ': honest, but not the best label here' : ': unacceptable'}`}>
            {tone === 'stop' && 'This hides or misdates the change. The audit trail records it anyway, so it reads as concealment, which is worse than the original error.'}
            {tone === 'warn' && (s.best === 'late' ? 'Use a labeled late entry for care documented after the fact; an addendum corrects an existing entry.' : 'A late entry documents care not yet charted; this situation corrects an existing entry, so use an addendum.')}
            {tone === 'ok' && (si === 3 ? 'Document what actually happened, decline to change the timing, disclose the delay to the family with your attending, and file a safety report.' : 'The date and author of the correction are identifiable and the change is clearly and permanently marked.')}
          </Verdict>
        </div>
      )}
    </Frame>
  );
}
