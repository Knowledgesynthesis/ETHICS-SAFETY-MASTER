import { useMemo, useState } from 'react';
import { Frame, Stat } from '../Frame';
import { Tree, type TreeNode } from '../Kit';
import { Segmented, Toggle, Slider, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import {
  hipaaVerdict, LEVEL_LABEL, SAFE_HARBOR, scoreRedactions, accessDeadline, accessDays, accessRuleFor, breachPlan, daysBetween, addDays, ACCESS_RULE,
  type Requester, type InfoKind, type Ctx, type Level, type FlowNode, type Redaction,
} from '@/lib/clinical/law';
import { Presets, Chip, DateText } from './ui';

/* ═════════════ 1. HIPAA disclosure engine */
const REQUESTERS: { v: Requester; l: string }[] = [
  { v: 'patient', l: 'Patient' },
  { v: 'family-bedside', l: 'Family at bedside' },
  { v: 'family-phone', l: 'Family by phone' },
  { v: 'clinician', l: 'Treating clinician' },
  { v: 'insurer', l: 'Patient’s health plan' },
  { v: 'employer', l: 'Employer' },
  { v: 'police', l: 'Police (no warrant)' },
  { v: 'public-health', l: 'Health department' },
  { v: 'court-order', l: 'Court order' },
  { v: 'subpoena', l: 'Attorney subpoena' },
  { v: 'researcher', l: 'Researcher' },
  { v: 'media', l: 'Reporter' },
];
const INFOS: { v: InfoKind; l: string }[] = [
  { v: 'lab', l: 'A lab result' },
  { v: 'full', l: 'Full chart' },
  { v: 'psychotherapy', l: 'Psychotherapy notes' },
  { v: 'sud', l: 'Part 2 SUD record' },
];
const CTXS: { v: Ctx; l: string }[] = [
  { v: 'capable', l: 'Patient capable' },
  { v: 'absent', l: 'Patient absent' },
  { v: 'incapacitated', l: 'Incapacitated' },
  { v: 'emergency', l: 'Emergency' },
  { v: 'threat', l: 'Serious threat' },
];
const HIPAA_PRESETS: { label: string; v: [Requester, InfoKind, Ctx] }[] = [
  { label: 'Sister at the bedside', v: ['family-bedside', 'lab', 'capable'] },
  { label: 'Daughter calls ICU', v: ['family-phone', 'lab', 'incapacitated'] },
  { label: 'Police want the chart', v: ['police', 'full', 'capable'] },
  { label: 'Plan wants therapy notes', v: ['insurer', 'psychotherapy', 'capable'] },
  { label: 'Patient wants own record', v: ['patient', 'full', 'capable'] },
  { label: 'Syphilis case report', v: ['public-health', 'lab', 'capable'] },
  { label: 'Attorney subpoena', v: ['subpoena', 'full', 'absent'] },
  { label: 'Threat to a named person', v: ['police', 'lab', 'threat'] },
  { label: 'SUD record to new doctor', v: ['clinician', 'sud', 'capable'] },
  { label: 'SUD record in overdose', v: ['clinician', 'sud', 'emergency'] },
  { label: 'Employer asks why', v: ['employer', 'lab', 'capable'] },
];
const LEVEL_TONE: Record<Level, Tone> = { required: 'info', permitted: 'ok', conditional: 'warn', authorization: 'warn', 'not-allowed': 'stop' };
const LEVEL_HUE: Record<Level, number> = { required: 210, permitted: 150, conditional: 38, authorization: 280, 'not-allowed': 0 };
const NODES: { k: FlowNode; label: string; sub: string }[] = [
  { k: 'who', label: 'Who asks?', sub: 'requester' },
  { k: 'special', label: 'Special record?', sub: 'notes, Part 2' },
  { k: 'patient', label: 'The patient', sub: '164.524' },
  { k: 'tpo', label: 'TPO', sub: '164.506' },
  { k: 'agree', label: 'Agree / object', sub: '164.510' },
  { k: 'public', label: 'Public interest', sub: '164.512' },
  { k: 'auth', label: 'Authorization', sub: '164.508' },
];

function FlowSvg({ path, level }: { path: FlowNode[]; level: Level }) {
  const W = 700, bw = 88, gap = (W - bw * NODES.length) / (NODES.length - 1);
  const last = path[path.length - 1];
  const hue = LEVEL_HUE[level];
  return (
    <div className="min-w-0 overflow-x-auto">
      <svg viewBox={`0 0 ${W} 96`} className="h-auto w-full min-w-[520px]" role="img" aria-label={`Decision path: ${path.join(' then ')}; result ${LEVEL_LABEL[level]}`}>
        {NODES.map((n, i) => {
          const x = i * (bw + gap);
          const on = path.includes(n.k);
          const end = n.k === last;
          return (
            <g key={n.k}>
              {i > 0 && (
                <line x1={x - gap + 2} x2={x - 4} y1={40} y2={40} stroke={on ? 'hsl(var(--foreground))' : 'currentColor'} strokeOpacity={on ? 0.8 : 0.2} strokeWidth={on ? 2.5 : 1.5} style={{ transition: 'all .35s' }} />
              )}
              <rect x={x} y={16} width={bw} height={48} rx={10}
                fill={end ? `hsl(${hue} 70% 50%)` : on ? `hsl(${hue} 70% 50% / 0.18)` : 'transparent'}
                stroke={on ? `hsl(${hue} 70% 45%)` : 'currentColor'} strokeOpacity={on ? 1 : 0.25} strokeWidth={end ? 2.5 : 1.5}
                style={{ transition: 'all .35s' }} />
              <text x={x + bw / 2} y={37} textAnchor="middle" fontSize={11} fontWeight={600} fill={end ? 'white' : 'currentColor'} opacity={on ? 1 : 0.5}>{n.label}</text>
              <text x={x + bw / 2} y={52} textAnchor="middle" fontSize={9} fill={end ? 'white' : 'currentColor'} opacity={on ? 0.9 : 0.4}>{n.sub}</text>
            </g>
          );
        })}
        <text x={W / 2} y={88} textAnchor="middle" fontSize={11} fill="currentColor" opacity={0.7}>Lit boxes = questions this request passed through; filled box = where it stopped</text>
      </svg>
    </div>
  );
}

export function HipaaEngine() {
  const [r, setR] = useState<Requester>('family-bedside');
  const [info, setInfo] = useState<InfoKind>('lab');
  const [ctx, setCtx] = useState<Ctx>('capable');
  const v = hipaaVerdict(r, info, ctx);
  return (
    <Frame id="hipaa-engine" title="HIPAA disclosure engine" sub="Pick who is asking, what they want and the situation. The engine returns what HIPAA (and Part 2) says, with the rule to cite." src={['lw-164-502', 'lw-164-510', 'lw-164-512', 'lw-164-508', 'lw-2-33']}>
      <div className="space-y-3">
        <Presets items={HIPAA_PRESETS} onPick={([a, b, c]) => { setR(a); setInfo(b); setCtx(c); }} />
        <div>
          <div className="mb-1 text-sm font-medium">Who is asking?</div>
          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4" role="radiogroup" aria-label="Requester">
            {REQUESTERS.map((o) => (
              <button key={o.v} type="button" role="radio" aria-checked={r === o.v} onClick={() => setR(o.v)}
                className={cn('rounded-lg border px-2 py-1.5 text-left text-xs transition sm:text-sm', r === o.v ? 'border-primary bg-primary/10 font-medium' : 'hover:bg-muted')}>
                {o.l}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Segmented label="What do they want?" value={info} options={INFOS} onChange={setInfo} />
          <Segmented label="Situation" value={ctx} options={CTXS} onChange={setCtx} />
        </div>
        <FlowSvg path={v.path} level={v.level} />
        <Verdict tone={LEVEL_TONE[v.level]} title={`${LEVEL_LABEL[v.level]}: ${v.title}`}>
          <p>{v.why}</p>
          {v.conditions.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-5">
              {v.conditions.map((c) => <li key={c}>{c}</li>)}
            </ul>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {v.cfr.map((c) => <Chip key={c}>{c}</Chip>)}
            <Cite ids={v.src} />
          </div>
        </Verdict>
        <p className="text-xs text-muted-foreground">HIPAA permits these disclosures; state law can add duties (reporting) or limits (stricter privacy for HIV, mental health or minors). Check your state.</p>
      </div>
    </Frame>
  );
}

/* ═════════════ 2. Family disclosure tree (164.510(b)) */
const FAMILY_NODES: Record<string, TreeNode> = {
  start: {
    q: 'Where is the conversation happening?',
    options: [
      { label: 'At the bedside, patient present', next: 'bedCap' },
      { label: 'Phone call or patient not present', next: 'phone' },
      { label: 'After the patient has died', next: 'death' },
      { label: 'A friend wants to pick up a prescription', next: 'pickup' },
    ],
  },
  bedCap: {
    q: 'Does the patient have capacity to decide right now?',
    options: [
      { label: 'Yes', next: 'bedAsk' },
      { label: 'No (sedated, delirious, unconscious)', next: 'best' },
    ],
  },
  bedAsk: {
    q: 'Which of these is true?',
    help: 'Any one of the three is enough. No written form is needed for family.',
    options: [
      { label: 'The patient agreed when asked', result: { tone: 'ok', title: 'Disclose what is relevant', body: 'Agreement may be oral. Share only what is directly relevant to this person’s involvement in care or payment.', src: ['lw-164-510'] } },
      { label: 'Given a chance to object, the patient did not', result: { tone: 'ok', title: 'Disclose what is relevant', body: '164.510(b)(2)(ii): no objection after a chance to object is enough.', src: ['lw-164-510'] } },
      { label: 'The patient invited them in and talks freely in front of them', result: { tone: 'ok', title: 'Reasonable inference: disclose what is relevant', body: '164.510(b)(2)(iii) lets you infer agreement from the circumstances, using professional judgment.', src: ['lw-164-510'] } },
      { label: 'The patient objected', result: { tone: 'stop', title: 'Do not disclose', body: 'A capable patient’s objection controls, even against a spouse or next of kin. You may still listen to the family.', src: ['lw-164-510'] } },
    ],
  },
  phone: {
    q: 'Can you reach a capable patient to ask first?',
    options: [
      { label: 'Yes', result: { tone: 'warn', title: 'Ask the patient first', body: 'Treat it like the bedside: agreement, no objection or a reasonable inference. Confirm who the caller is.', src: ['lw-164-510'] } },
      { label: 'No: the patient is incapacitated or unreachable in an emergency', next: 'best' },
    ],
  },
  best: {
    q: 'Did the patient voice an objection earlier, and is this person involved in care?',
    options: [
      { label: 'Involved, no known objection', result: { tone: 'ok', title: 'Use best-interest judgment', body: '164.510(b)(3): if disclosure is in the patient’s best interests, share only what is directly relevant to this person’s involvement, or what is needed to tell family of location, general condition or death. Re-ask once capacity returns.', src: ['lw-164-510'] } },
      { label: 'The patient objected before losing capacity', result: { tone: 'stop', title: 'Honor the earlier objection', body: 'A known prior objection still limits what you share. Notify of location and general condition only if needed and consistent with it.', src: ['lw-164-510'] } },
      { label: 'Caller says they are family but you cannot confirm it', result: { tone: 'warn', title: 'Verify before sharing', body: 'Confirm identity and role (call back through the chart number, ask details only family would know). Share nothing clinical until you are reasonably sure.', src: ['lw-164-510'] } },
    ],
  },
  death: {
    q: 'Was this person involved in care or payment before death?',
    options: [
      { label: 'Yes, and the patient expressed no contrary wish', result: { tone: 'ok', title: 'Disclose what is relevant', body: '164.510(b)(5): share PHI relevant to their involvement unless inconsistent with a prior expressed preference you know of. PHI stays protected for 50 years after death.', src: ['lw-164-510', 'lw-164-502'] } },
      { label: 'Yes, but the patient said not to tell them', result: { tone: 'stop', title: 'Honor the known preference', body: 'A known prior preference survives death. The personal representative (executor) can still exercise the patient’s rights.', src: ['lw-164-510', 'lw-164-502'] } },
      { label: 'No, they were not involved', result: { tone: 'warn', title: 'Go through the personal representative', body: 'The executor or administrator stands in the patient’s shoes for access (164.502(g)(4)).', src: ['lw-164-502'] } },
    ],
  },
  pickup: {
    q: 'Can you reasonably infer the patient wants this person to pick it up?',
    options: [
      { label: 'Yes (they have the name, the patient sent them)', result: { tone: 'ok', title: 'Hand over the prescription', body: '164.510(b)(3) allows professional judgment and experience to let someone pick up filled prescriptions, supplies, X-rays or similar items.', src: ['lw-164-510'] } },
      { label: 'No, and something seems wrong', result: { tone: 'stop', title: 'Do not release', body: 'Inference has to be reasonable. Contact the patient.', src: ['lw-164-510'] } },
    ],
  },
};

export function FamilyDisclosure() {
  return <Tree id="family-disclosure" title="Talking to family: 164.510(b)" sub="Bedside, phone and after death. Each path ends in the rule that applies." src={['lw-164-510']} start="start" nodes={FAMILY_NODES} />;
}

/* ═════════════ 3. Safe Harbor redaction game */
type Tok = Redaction & { text: string; why: string };
type Piece = string | Tok;
const T = (id: string, text: string, identifier: string | null, why: string): Tok => ({ id, text, identifier, why });

const DOC: Piece[][] = [
  ['DISCHARGE SUMMARY. Patient: ', T('name', 'Rosa Delgado-Okafor', 'A', 'Patient name.'), '. MRN ', T('mrn', '00482913', 'H', 'Medical record number.'), '. DOB ', T('dob', '07/22/1981', 'C', 'Birth date: every date element except year must go.'), ' (age ', T('age45', '45', null, 'Ages 89 and under may stay.'), '). Admitted ', T('adm', '03/14/2026', 'C', 'Admission date.'), ', discharged the same week.'],
  ['Address: ', T('street', '1180 Larch Street', 'B', 'Street address.'), ', ', T('city', 'Millbrook', 'B', 'City is below state level.'), ', ', T('state', 'Oregon', null, 'State may stay.'), ' ', T('zip', '97214', 'B', 'A full 5-digit ZIP must go.'), '. Phone ', T('phone', '(503) 555-0148', 'D', 'Telephone number.'), '; fax ', T('fax', '(503) 555-0199', 'E', 'Fax number.'), '; email ', T('email', 'rdo81@example.com', 'F', 'Email address.'), '.'],
  ['Insurance member ID ', T('member', 'QHP-7731-2209', 'I', 'Health plan beneficiary number.'), '; billing account ', T('acct', 'A-55190', 'J', 'Account number.'), '; SSN ', T('ssn', '000-12-3456', 'G', 'Social Security number (even a fake-looking one).'), '. Driver’s license ', T('dl', 'OR 7781204', 'K', 'License number.'), '.'],
  ['History: ', T('dx', 'type 1 diabetes', null, 'Diagnoses are not identifiers.'), ', admitted ', T('march', 'in March', 'C', 'A month is a date element below year.'), ' with ', T('dka', 'diabetic ketoacidosis', null, 'Clinical content may stay.'), '. Insulin pump serial ', T('pump', 'MT-55-80213', 'M', 'Device serial number.'), '. Arrived in a car with plate ', T('plate', '8KZ-441', 'L', 'Vehicle identifier.'), '.'],
  ['Labs: ', T('a1c', 'HbA1c 9.1%', null, 'Lab values may stay.'), ', ', T('ph', 'pH 7.18', null, 'Lab values may stay.'), '. Discharged on ', T('med', 'insulin glargine', null, 'Medications may stay.'), '. Registry year ', T('year', '2026', null, 'Year alone may stay.'), '. Registry 3-digit ZIP ', T('zip3', '972', null, 'This 3-digit area has more than 20,000 people, so it may stay.'), '.'],
  ['Social: works at ', T('emp', 'Pinecrest Bakery', 'A', 'Employer names count as names.'), '. Brother ', T('bro', 'Tunde Okafor', 'A', 'Relatives’ names count.'), ' lives in ', T('town', 'Wren Hollow', 'B', 'A town name is geography below the state, even for a relative.'), '. Grandmother, age ', T('age93', '93', 'C', 'Ages over 89 must be removed or grouped as 90+.'), ', helps with meals.'],
  ['Portal: ', T('url', 'https://portal.example.com/u/rdo81', 'N', 'Web URL.'), ', last login from IP ', T('ip', '203.0.113.45', 'O', 'IP address.'), '. Voiceprint login enrolled (', T('voice', 'voiceprint file VP-20931', 'P', 'Biometric identifier.'), '). Chart photo: ', T('photo', 'full-face photo IMG_0412', 'Q', 'Full-face photograph.'), '. Hospital volunteer badge ', T('badge', '#V-3318', 'R', 'Any other unique identifying number.'), '.'],
];
const TOKENS: Tok[] = DOC.flat().filter((p): p is Tok => typeof p !== 'string');

export function SafeHarbor() {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState(false);
  const score = useMemo(() => scoreRedactions(TOKENS, picked), [picked]);
  const toggle = (id: string) => { setChecked(false); setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }); };
  const coveredLetters = new Set(TOKENS.filter((t) => t.identifier && picked.has(t.id)).map((t) => t.identifier));
  return (
    <Frame id="safe-harbor" title="Safe Harbor redaction" sub="Tap every identifier to black it out. Leave clinical content and allowed items alone. Then check." src={['lw-164-514']}>
      <div className="space-y-3">
        <div className="rounded-xl border bg-background p-3 text-sm leading-7">
          {DOC.map((line, i) => (
            <p key={i} className="mb-1">
              {line.map((p, j) => typeof p === 'string' ? <span key={j}>{p}</span> : (
                <button key={p.id} type="button" onClick={() => toggle(p.id)} aria-pressed={picked.has(p.id)}
                  title={checked ? p.why : undefined}
                  className={cn('rounded px-0.5 underline decoration-dotted underline-offset-4 transition',
                    picked.has(p.id) ? 'bg-foreground text-background' : 'hover:bg-muted',
                    checked && p.identifier && !picked.has(p.id) && 'ring-2 ring-rose-500',
                    checked && !p.identifier && picked.has(p.id) && 'ring-2 ring-amber-500')}>
                  {p.text}
                </button>
              ))}
            </p>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setChecked(true)}>Check redactions</Button>
          <Button variant="outline" onClick={() => { setPicked(new Set()); setChecked(false); }}>Reset</Button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Identifiers removed" value={`${score.hits}/${score.total}`} />
          <Stat label="Missed" value={checked ? score.misses : '?'} tone={checked && score.misses ? 'hsl(0 70% 50%)' : undefined} />
          <Stat label="Over-redacted" value={checked ? score.over : '?'} tone={checked && score.over ? 'hsl(35 85% 45%)' : undefined} />
        </div>
        <div aria-label="Identifier types covered" className="flex flex-wrap gap-1">
          {SAFE_HARBOR.map((s) => (
            <span key={s.k} title={s.label} className={cn('grid h-7 w-7 place-items-center rounded-md border text-xs font-semibold transition', coveredLetters.has(s.k) ? 'border-emerald-500 bg-emerald-500/20' : 'opacity-50')}>{s.k}</span>
          ))}
        </div>
        {checked && (
          <Verdict tone={score.pass ? 'ok' : score.misses ? 'stop' : 'warn'} title={score.pass ? 'De-identified under Safe Harbor' : score.misses ? `${score.misses} identifier${score.misses > 1 ? 's' : ''} still visible (red rings)` : `${score.over} allowed item${score.over > 1 ? 's' : ''} removed (amber rings)`}>
            <ul className="list-disc space-y-0.5 pl-5">
              {TOKENS.filter((t) => (t.identifier && !picked.has(t.id)) || (!t.identifier && picked.has(t.id))).map((t) => (
                <li key={t.id}><b>{t.text}</b>: {t.why}{t.identifier ? ` (type ${t.identifier})` : ''}</li>
              ))}
            </ul>
            {score.pass && <p>All 18 types appear in this note. Safe Harbor also requires no actual knowledge that the rest could identify the patient.</p>}
          </Verdict>
        )}
      </div>
    </Frame>
  );
}

/* ═════════════ 4. Access and breach clocks */
function Timeline({ start, marks, end }: { start: string; end: string; marks: { iso: string; label: string; hue: number }[] }) {
  const W = 640, x0 = 20, x1 = W - 20;
  const span = Math.max(1, daysBetween(start, end));
  const x = (iso: string) => x0 + (Math.min(span, Math.max(0, daysBetween(start, iso))) / span) * (x1 - x0);
  const weeks = Math.floor(span / 7);
  return (
    <div className="min-w-0 overflow-x-auto">
      <svg viewBox={`0 0 ${W} 92`} className="h-auto w-full min-w-[460px]" role="img" aria-label={`Timeline from ${start}: ${marks.map((m) => `${m.label} ${m.iso}`).join('; ')}`}>
        <rect x={x0} y={38} width={x1 - x0} height={10} rx={5} className="fill-muted" />
        {Array.from({ length: weeks + 1 }, (_, i) => (
          <line key={i} x1={x0 + ((i * 7) / span) * (x1 - x0)} x2={x0 + ((i * 7) / span) * (x1 - x0)} y1={34} y2={52} stroke="currentColor" strokeOpacity={0.15} />
        ))}
        {marks.map((m, i) => (
          <g key={m.label} style={{ transition: 'transform .5s' }} transform={`translate(${x(m.iso)} 0)`}>
            <rect x={-(x(m.iso) - x0)} y={38} width={x(m.iso) - x0} height={10} rx={5} fill={`hsl(${m.hue} 70% 50% / 0.35)`} style={{ transition: 'all .5s' }} />
            <line x1={0} x2={0} y1={i % 2 ? 48 : 20} y2={i % 2 ? 70 : 38} stroke={`hsl(${m.hue} 70% 45%)`} strokeWidth={2} />
            <circle cx={0} cy={43} r={5} fill={`hsl(${m.hue} 70% 50%)`} />
            <text x={0} y={i % 2 ? 82 : 14} textAnchor="middle" fontSize={10} fill="currentColor">{m.label}</text>
          </g>
        ))}
        <text x={x0} y={64} fontSize={9} fill="currentColor" opacity={0.6}>Day 0</text>
      </svg>
    </div>
  );
}

export function AccessClock() {
  const [mode, setMode] = useState<'access' | 'breach'>('access');
  const [req, setReq] = useState('2026-12-20');
  const [ext, setExt] = useState(false);
  const [hold, setHold] = useState(false);
  const [disc, setDisc] = useState('2026-03-02');
  const [affected, setAffected] = useState(620);
  const [inState, setInState] = useState(620);
  const rule = accessRuleFor(req);
  const due = accessDeadline(req, ext);
  const plan = breachPlan(disc, affected, Math.min(inState, affected));
  return (
    <Frame id="access-clock" title="Deadline clocks" sub="Right of access (now 30 + 30; 15 + 30 from Jul 19, 2027), results release, and breach notification." src={['lw-164-524', 'lw-fr-2026-privacy', 'lw-171', 'lw-164-404', 'lw-164-406', 'lw-164-408']}>
      <div className="space-y-3">
        <Segmented value={mode} onChange={setMode} options={[{ v: 'access', l: 'Patient access request' }, { v: 'breach', l: 'Breach discovered' }]} />
        {mode === 'access' ? (
          <>
            <Presets label="Try a date" items={[{ label: 'Request Dec 20, 2026', v: '2026-12-20' }, { label: 'Request Mar 1, 2027', v: '2027-03-01' }, { label: 'Request Aug 2, 2027', v: '2027-08-02' }]} onPick={setReq} />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm"><span className="font-medium">Request received</span>
                <input type="date" value={req} onChange={(e) => e.target.value && setReq(e.target.value)} className="mt-1 w-full rounded-lg border bg-background px-2 py-1.5" />
              </label>
              <Toggle label="Use the one 30-day extension" hint="Needs written notice of the reason and new date within the first period" on={ext} onChange={setExt} />
            </div>
            <Timeline start={req} end={addDays(req, Math.max(60, accessDays(rule, true)))} marks={[
              { iso: addDays(req, accessDays(rule, false)), label: `Day ${accessDays(rule, false)}`, hue: 200 },
              ...(ext ? [{ iso: due, label: `Extended: day ${accessDays(rule, true)}`, hue: 30 }] : []),
            ]} />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label="Rule that binds" value={rule === 'new' ? '15-day rule' : '30-day rule'} />
              <Stat label="Act by" value={<DateText iso={due} />} />
              <Stat label="Days" value={accessDays(rule, ext)} />
            </div>
            <Verdict tone="info" title={rule === 'new' ? 'New rule applies (compliance date has passed)' : 'Current rule applies'}>
              The Nov 19, 2026 final rule takes effect <DateText iso={ACCESS_RULE.effective} />, with compliance required by <DateText iso={ACCESS_RULE.compliance} />. A shorter state deadline wins. Fees must be reasonable and cost-based.
            </Verdict>
            <Toggle label="Practice holds new results from the portal until a clinician reviews them" on={hold} onChange={setHold} />
            {hold
              ? <Verdict tone="stop" title="Likely information blocking">A blanket delay for clinician review is likely interference. The Preventing Harm exception needs an individualized determination; offer patients the choice to wait for a call instead.</Verdict>
              : <Verdict tone="ok" title="Results released when final">Patients may see results as soon as they are available. Use supportive messaging and let patients opt to wait for a call.</Verdict>}
          </>
        ) : (
          <>
            <Presets label="Try a breach" items={[{ label: '620 in one state', v: [620, 620] as [number, number] }, { label: '1,240 split 820/420', v: [1240, 820] as [number, number] }, { label: 'Exactly 500', v: [500, 500] as [number, number] }, { label: '180 patients', v: [180, 180] as [number, number] }]} onPick={([a, b]) => { setAffected(a); setInState(b); }} />
            <label className="block text-sm"><span className="font-medium">Breach discovered</span>
              <input type="date" value={disc} onChange={(e) => e.target.value && setDisc(e.target.value)} className="mt-1 w-full rounded-lg border bg-background px-2 py-1.5 sm:w-60" />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Slider label="People affected" value={affected} min={1} max={3000} onChange={(n) => { setAffected(n); if (inState > n) setInState(n); }} />
              <Slider label="Most in any one state" value={Math.min(inState, affected)} min={1} max={affected} onChange={setInState} />
            </div>
            <Timeline start={disc} end={plan.hhs > plan.individuals ? plan.hhs : plan.individuals} marks={[
              { iso: plan.individuals, label: 'Individuals (60 days)', hue: 200 },
              ...(plan.media ? [{ iso: plan.media, label: 'Media', hue: 330 }] : []),
              ...(plan.hhsMode === 'annual-log' ? [{ iso: plan.hhs, label: 'HHS annual log', hue: 30 }] : []),
            ]} />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Stat label="Individuals by" value={<DateText iso={plan.individuals} />} />
              <Stat label="HHS" value={plan.hhsMode === 'with-individuals' ? 'With individuals' : <DateText iso={plan.hhs} />} />
              <Stat label="Media" value={plan.media ? 'Required' : 'Not required'} />
            </div>
            <Verdict tone={affected >= 500 ? 'stop' : 'warn'} title={affected >= 500 ? '500 or more: notify HHS at the same time as individuals' : 'Under 500: log it and report to HHS within 60 days after year end'}>
              Media notice is required only when more than 500 residents of one state are affected (counted per state). Sixty days is the outer limit; notice is due without unreasonable delay. Unsecured PHI is presumed breached unless a 4-factor risk assessment shows a low probability of compromise.
            </Verdict>
          </>
        )}
      </div>
    </Frame>
  );
}
