import type { SelfTest } from './selftest';

/* ════════════════════════════════════════════════════════════════════
   Foundations engines: principle compass, four topics, escalation ladder,
   SPIKES scoring, NURSE matching, SDM audit, interpreter rules,
   disclosure scoring, CANDOR timeline. Pure data + functions, no React.
   ════════════════════════════════════════════════════════════════════ */

/* ───────────── 1. Principle compass */
export type Principle = 'autonomy' | 'beneficence' | 'nonmaleficence' | 'justice';
export const PRINCIPLES: Principle[] = ['autonomy', 'beneficence', 'nonmaleficence', 'justice'];
export const PRINCIPLE_LABEL: Record<Principle, string> = {
  autonomy: 'Respect for autonomy', beneficence: 'Beneficence', nonmaleficence: 'Nonmaleficence', justice: 'Justice',
};
/** What the patient or family is doing in the scenario. */
export type ScenarioKind = 'refusal' | 'request' | 'nondisclosure' | 'confidentiality';
export interface CompassFacts { capacity: boolean; harmOthers: boolean; emergency: boolean; scarcity: boolean }
export interface CompassScenario {
  id: string; title: string; vignette: string; kind: ScenarioKind; facts: CompassFacts;
  /** baseline pulls 0-10 before the toggles act */
  base: Record<Principle, number>;
}
export const COMPASS_SCENARIOS: CompassScenario[] = [
  { id: 'transfusion', title: 'Refuses transfusion', kind: 'refusal', vignette: 'A 34-year-old with a bleeding ulcer and Hb 6.1 g/dL refuses blood for religious reasons; she can explain the risk of death in her own words.', facts: { capacity: true, harmOthers: false, emergency: true, scarcity: false }, base: { autonomy: 6, beneficence: 6, nonmaleficence: 3, justice: 1 } },
  { id: 'delirium', title: 'Delirious, wants to leave', kind: 'refusal', vignette: 'A 78-year-old with sepsis pulls out his IV and demands to leave; he is disoriented and cannot describe his illness.', facts: { capacity: false, harmOthers: false, emergency: true, scarcity: false }, base: { autonomy: 4, beneficence: 6, nonmaleficence: 4, justice: 1 } },
  { id: 'tb', title: 'Active TB, refuses isolation', kind: 'refusal', vignette: 'A 45-year-old with smear-positive pulmonary TB understands the diagnosis but refuses isolation and plans to return to his shared shelter.', facts: { capacity: true, harmOthers: true, emergency: false, scarcity: false }, base: { autonomy: 5, beneficence: 4, nonmaleficence: 4, justice: 3 } },
  { id: 'threat', title: 'Threat to a named person', kind: 'confidentiality', vignette: 'In clinic, a 29-year-old tells you he has bought a gun and plans to shoot his former partner, whom he names.', facts: { capacity: true, harmOthers: true, emergency: false, scarcity: false }, base: { autonomy: 4, beneficence: 3, nonmaleficence: 4, justice: 2 } },
  { id: 'dont-tell', title: '"Don\'t tell Mom"', kind: 'nondisclosure', vignette: 'A capacitated 70-year-old\'s son asks you not to tell her that her biopsy shows metastatic cancer. She has not said how she wants news delivered.', facts: { capacity: true, harmOthers: false, emergency: false, scarcity: false }, base: { autonomy: 5, beneficence: 4, nonmaleficence: 4, justice: 1 } },
  { id: 'everything', title: '"Do everything"', kind: 'request', vignette: 'The family of a 66-year-old with multiorgan failure and no realistic chance of surviving to discharge demands CPR and dialysis.', facts: { capacity: false, harmOthers: false, emergency: false, scarcity: false }, base: { autonomy: 4, beneficence: 3, nonmaleficence: 6, justice: 2 } },
  { id: 'vent', title: 'Last ventilator', kind: 'request', vignette: 'During a declared surge, two patients need the last ventilator; one has a far higher likelihood of short-term survival.', facts: { capacity: true, harmOthers: false, emergency: true, scarcity: true }, base: { autonomy: 3, beneficence: 5, nonmaleficence: 3, justice: 6 } },
  { id: 'antibiotic', title: 'Wants antibiotics for a cold', kind: 'request', vignette: 'A capacitated 30-year-old with 3 days of rhinorrhea and a normal exam insists on antibiotics.', facts: { capacity: true, harmOthers: false, emergency: false, scarcity: false }, base: { autonomy: 4, beneficence: 3, nonmaleficence: 5, justice: 2 } },
];

export interface CompassResult {
  pulls: Record<Principle, number>;
  governs: Principle;
  rule: string;
  step: string;
  why: string;
  yields: { p: Principle; because: string }[];
  src: string[];
}

const clamp = (v: number, lo = 0, hi = 10) => Math.max(lo, Math.min(hi, v));

/** Rules in priority order; the first that fits governs. */
export function compass(s: CompassScenario, f: CompassFacts): CompassResult {
  const p: Record<Principle, number> = { ...s.base };
  p.autonomy += f.capacity ? 3 : -2;
  if (f.emergency) p.beneficence += 2;
  if (f.harmOthers) p.nonmaleficence += 4;
  if (f.scarcity) p.justice += 4;
  let governs: Principle; let rule: string; let step: string; let why: string; let src: string[];
  if (f.harmOthers) {
    governs = 'nonmaleficence';
    rule = 'Harm principle: a serious, foreseeable risk to identifiable others limits autonomy and confidentiality.';
    step = s.kind === 'confidentiality'
      ? 'Take reasonable steps to protect the named person: warn them or notify police as state law directs, and evaluate the patient for an emergency hold.'
      : 'Use the least restrictive measure that protects others (counsel first, then legally authorized isolation or reporting); keep treating the patient.';
    why = 'Autonomy covers choices about one\'s own body; it does not license serious harm to third parties.';
    src = ['fd-tarasoff', 'fd-bc9'];
  } else if (f.scarcity && s.kind === 'request') {
    governs = 'justice';
    rule = 'Scarce resources go by medical need under a transparent policy, not by who asks.';
    step = 'Apply the institution\'s triage protocol (urgency, likelihood and duration of benefit); explain the policy to the patient or family who is denied.';
    why = 'Social worth, past use of resources and contribution to illness are not acceptable criteria.';
    src = ['fd-ama-11-1-3', 'fd-bc9'];
  } else if (!f.capacity && f.emergency) {
    governs = 'beneficence';
    rule = 'Emergency exception: no capacity, urgent need, no surrogate available, so treat.';
    step = 'Treat now under the emergency exception; inform the patient or surrogate at the earliest opportunity and seek consent for ongoing care.';
    why = 'A choice the patient cannot make is not an autonomous refusal; still honor known prior wishes such as a valid advance directive.';
    src = ['fd-ama-2-1-1', 'fd-belmont'];
  } else if (s.kind === 'request') {
    governs = 'nonmaleficence';
    rule = 'Autonomy is a right to refuse and to choose among reasonable options, not a right to demand interventions that cannot achieve their goal.';
    step = f.capacity
      ? 'Explore what the patient hopes the treatment will do, explain why it will not help, offer what will (symptom care), and do not prescribe it.'
      : 'Hold a family meeting on goals, reassure that comfort care continues, negotiate a plan; if the demand persists, use the institution\'s fair process (ethics committee, transfer).';
    why = 'Physicians are not required to offer or provide interventions that cannot reasonably yield the intended benefit.';
    src = ['fd-ama-5-5', 'fd-bc9'];
  } else if (f.capacity) {
    governs = 'autonomy';
    if (s.kind === 'nondisclosure') {
      rule = 'Veracity: withholding a capacitated patient\'s diagnosis without her consent is ethically unacceptable.';
      step = 'Ask the patient how much she wants to know and who should be present; tell the son you will follow her wishes.';
      why = 'Families can shape how news is delivered, not whether a capacitated patient gets it. Only the patient can waive information.';
      src = ['fd-ama-2-1-3', 'fd-belmont'];
    } else {
      rule = 'A capacitated, informed refusal of one\'s own treatment stands, even when it risks death.';
      step = 'Confirm capacity and understanding, explore reasons and alternatives (e.g., bloodless strategies), document the informed refusal, keep caring for the patient.';
      why = 'Beneficence and nonmaleficence shape the options you offer; they do not override a capacitated choice about the patient\'s own body.';
      src = ['fd-belmont', 'fd-ama-5-3'];
    }
  } else {
    governs = 'beneficence';
    rule = 'No capacity, no emergency: a surrogate decides by substituted judgment (the patient\'s known wishes) or, failing that, best interests.';
    step = 'Identify the surrogate and any advance directive; decide on the patient\'s values, not the team\'s or family\'s preferences.';
    why = 'Respect for persons protects those with diminished autonomy; autonomy carries forward through prior wishes.';
    src = ['fd-belmont', 'fd-ama-2-1-1'];
  }
  (Object.keys(p) as Principle[]).forEach((k) => { p[k] = clamp(p[k]); });
  const others = PRINCIPLES.filter((k) => k !== governs).map((k) => p[k]);
  p[governs] = clamp(Math.max(p[governs], Math.max(...others) + 1));
  const yieldWhy: Record<Principle, string> = {
    autonomy: f.capacity ? 'it covers self-regarding choices, not harm to others, demands for ineffective care, or a larger share of scarce goods' : 'the patient cannot exercise it now; prior wishes still count',
    beneficence: 'doing good for the patient never authorizes overriding a capacitated refusal or taking from others',
    nonmaleficence: 'the risk at stake falls on the patient\'s own interests, which a capacitated patient may weigh',
    justice: f.scarcity ? 'allocation is not the question here' : 'no scarce resource or fairness claim is in play',
  };
  const yields = PRINCIPLES.filter((k) => k !== governs).map((k) => ({ p: k, because: yieldWhy[k] }));
  return { pulls: p, governs, rule, step, why, yields, src };
}

/* ───────────── 2. Four topics (Jonsen) */
export type Box = 'indications' | 'preferences' | 'qol' | 'context';
export const BOXES: { id: Box; label: string; principles: string; hue: number }[] = [
  { id: 'indications', label: 'Medical indications', principles: 'Beneficence, nonmaleficence', hue: 205 },
  { id: 'preferences', label: 'Patient preferences', principles: 'Respect for autonomy', hue: 150 },
  { id: 'qol', label: 'Quality of life', principles: 'Beneficence, nonmaleficence, autonomy', hue: 35 },
  { id: 'context', label: 'Contextual features', principles: 'Justice and fairness', hue: 285 },
];
export interface Finding { id: string; box: Box; text: string; key: boolean }
export interface FourBoxCase {
  id: string; title: string; summary: string; findings: Finding[];
  conflicts: { a: string; b: string; text: string }[];
  resolution: string; src: string[];
}
export const FOUR_BOX_CASES: FourBoxCase[] = [
  {
    id: 'peg', title: 'Feeding tube after stroke', src: ['fd-jonsen', 'fd-uw-4box', 'fd-ama-5-3'],
    summary: 'An 82-year-old with a large left MCA stroke cannot swallow safely or communicate. The team proposes a PEG tube. Her daughter (named health care agent) says her mother "never wanted to live hooked to machines"; her son wants "everything done."',
    findings: [
      { id: 'p1', box: 'indications', text: 'Severe dysphagia; aspiration on swallow study', key: true },
      { id: 'p2', box: 'indications', text: 'PEG would provide nutrition but not restore function', key: true },
      { id: 'p3', box: 'preferences', text: 'Patient lacks capacity now', key: true },
      { id: 'p4', box: 'preferences', text: 'Named health care agent: daughter', key: true },
      { id: 'p5', box: 'preferences', text: 'Repeated prior statements refusing life on machines', key: true },
      { id: 'p6', box: 'qol', text: 'Likely permanent aphasia and dependence in all ADLs', key: true },
      { id: 'p7', box: 'qol', text: 'A team member says privately, "her life is not worth living"', key: false },
      { id: 'p8', box: 'context', text: 'Son disagrees and threatens to sue', key: true },
      { id: 'p9', box: 'context', text: 'Nursing home bed requires a feeding plan', key: false },
    ],
    conflicts: [
      { a: 'p2', b: 'p5', text: 'Indications vs preferences: an intervention that works for nutrition meets a prior refusal of life on machines. Prior wishes, voiced by the agent, govern.' },
      { a: 'p4', b: 'p8', text: 'Preferences vs context: the legally designated agent outranks a disagreeing sibling; a family meeting addresses the son\'s grief, but he has no veto.' },
      { a: 'p6', b: 'p7', text: 'Quality of life is judged from the patient\'s own values, not an observer\'s bias.' },
    ],
    resolution: 'Patient preferences, voiced by the designated agent through substituted judgment, carry the most weight: forgo the PEG, offer careful hand feeding for comfort and palliative care, and hold a family meeting. Not starting a PEG is ethically the same as stopping one later. Request ethics consultation if the son still objects; a threat to sue does not change who decides.',
  },
  {
    id: 'teen-chemo', title: 'Teen refuses chemotherapy', src: ['fd-jonsen', 'fd-uw-4box', 'fd-ama-10-7-1'],
    summary: 'A 15-year-old with newly diagnosed Hodgkin lymphoma (high cure rate with standard treatment) refuses chemotherapy after reading about infertility; her parents support treatment.',
    findings: [
      { id: 't1', box: 'indications', text: 'Highly curable with standard therapy; likely fatal without it', key: true },
      { id: 't2', box: 'indications', text: 'Fertility preservation can be offered before treatment', key: true },
      { id: 't3', box: 'preferences', text: 'Minor: parents give permission; teen gives or withholds assent', key: true },
      { id: 't4', box: 'preferences', text: 'Her objection centers on fertility, a specific fear', key: true },
      { id: 't5', box: 'qol', text: 'Short-term side effects; good long-term function expected if cured', key: true },
      { id: 't6', box: 'context', text: 'Parents and teen disagree', key: true },
      { id: 't7', box: 'context', text: 'Hospital worried about publicity', key: false },
    ],
    conflicts: [
      { a: 't1', b: 't3', text: 'Indications vs assent: when treatment is likely curative and refusal likely fatal, parental permission and best interests prevail over dissent, but dissent still deserves serious work.' },
      { a: 't4', b: 't2', text: 'The stated reason is addressable: offering fertility preservation may turn dissent into assent.' },
    ],
    resolution: 'Medical indications and best interests weigh heavily because treatment is curative. The next step is not to override her at once but to address her specific fear (fertility preservation referral), involve adolescent psychology, and seek assent. If she still refuses, parental permission supports treatment, with ethics consultation for support.',
  },
];
export interface FourBoxEval { ticked: number; keyFound: number; keyTotal: number; distractors: number; lit: FourBoxCase['conflicts']; missingBoxes: Box[]; ready: boolean }
export function fourBoxEval(c: FourBoxCase, ticked: string[]): FourBoxEval {
  const T = new Set(ticked);
  const key = c.findings.filter((f) => f.key);
  const keyFound = key.filter((f) => T.has(f.id)).length;
  const distractors = c.findings.filter((f) => !f.key && T.has(f.id)).length;
  const lit = c.conflicts.filter((x) => T.has(x.a) && T.has(x.b));
  const missingBoxes = BOXES.map((b) => b.id).filter((b) => !c.findings.some((f) => f.box === b && f.key && T.has(f.id)));
  return { ticked: T.size, keyFound, keyTotal: key.length, distractors, lit, missingBoxes, ready: keyFound === key.length };
}

/* ───────────── 3. Escalation ladder (ethics consult) */
export const LADDER = [
  { id: 'emergency', label: 'Treat now (emergency)', detail: 'No capacity, no surrogate, and delay would harm: use the emergency exception, then sort out the conflict after stabilizing.' },
  { id: 'facts', label: 'Clarify the facts', detail: 'Prognosis, capacity, who the legal surrogate is, what the patient said before. Many "ethics" conflicts are gaps in facts or communication.' },
  { id: 'meeting', label: 'Family meeting', detail: 'Interdisciplinary meeting with one consistent prognosis, the patient\'s values at the center, a recommendation, and a plan.' },
  { id: 'palliative', label: 'Palliative care', detail: 'Symptom burden, suffering, grief or mistrust driving the conflict: palliative care consultation.' },
  { id: 'ethics', label: 'Ethics consultation', detail: 'Values conflict that persists after good communication. Anyone (patient, family, nurse, resident) may request; advice is not binding.' },
  { id: 'legal', label: 'Legal / court', detail: 'Surrogate acting against known wishes or the patient\'s interests, or parents refusing life-saving care for a child: risk management, guardianship or court order (child protective services for children).' },
] as const;
export interface EscalationAnswers {
  emergency: boolean; factsClear: boolean; meetingHeld: boolean; sufferingDriven: boolean; persistsAfterMeeting: boolean; surrogateAbuse: boolean;
}
/** Returns the ladder index of the right next step. */
export function escalate(a: EscalationAnswers): number {
  if (a.emergency) return 0;
  if (a.surrogateAbuse && a.factsClear) return 5;
  if (!a.factsClear) return 1;
  if (!a.meetingHeld) return 2;
  if (a.sufferingDriven) return 3;
  if (a.persistsAfterMeeting) return 4;
  return 2;
}

/* ───────────── 4. SPIKES simulator */
export type Quality = 2 | 1 | 0;
export interface SpikesOption { text: string; q: Quality; feedback: string; reply: string; nurse?: 'N' | 'U' | 'R' | 'S' | 'E' }
export interface SpikesStage { key: string; letter: string; name: string; prompt: string; options: SpikesOption[] }
export const SPIKES: SpikesStage[] = [
  {
    key: 'S1', letter: 'S', name: 'Setting up', prompt: 'A bone marrow test shows acute lymphoblastic leukemia in 6-year-old Mateo. His parents, Ana and Luis, are at the bedside; the TV is on and Mateo is playing a game. You:',
    options: [
      { text: 'Arrange a private room, ask a child life specialist to stay with Mateo, hand off your pager, and sit down with both parents and his nurse.', q: 2, feedback: 'Setting: privacy, the right people present, sitting down, no interruptions.', reply: 'Ana and Luis follow you into the family room and sit, holding hands.' },
      { text: 'Pull the curtain, mute the TV, and talk standing at the foot of the bed.', q: 1, feedback: 'Better than nothing, but a curtain is not privacy, standing signals hurry, and the child hears everything.', reply: 'Luis glances at Mateo, who has stopped playing to listen.' },
      { text: 'Catch the father in the hallway so the mother is not upset.', q: 0, feedback: 'Never give the news in a hallway or exclude a parent; both decision-makers should hear it together, in private.', reply: 'Luis looks around, startled: "Here? Shouldn\'t Ana hear this?"' },
    ],
  },
  {
    key: 'P', letter: 'P', name: 'Perception', prompt: 'Seated in the family room. Your first words:',
    options: [
      { text: '"I\'m sure the other doctors explained everything, so I\'ll get right to it."', q: 0, feedback: 'Assumes understanding; you lose the chance to find and correct misconceptions.', reply: 'Luis frowns: "Honestly, nobody explained much."' },
      { text: '"Before I go over the results, can you tell me what you understand about why we did the bone marrow test?"', q: 2, feedback: 'Ask before you tell: learn their starting point and any misconceptions.', reply: 'Ana: "They said his blood counts were off... we\'re scared it\'s something serious."' },
      { text: '"How are you both holding up today?"', q: 1, feedback: 'A kind opener, but it does not assess what they know.', reply: '"Tired. Just tell us what\'s going on."' },
    ],
  },
  {
    key: 'I', letter: 'I', name: 'Invitation', prompt: 'They suspect something serious. Next:',
    options: [
      { text: '"So, the results are back." Then read through the pathology report.', q: 0, feedback: 'Skips the invitation; people differ in how much detail they can take in at once.', reply: 'Both parents tense as you start reading lab values.' },
      { text: '"Do you want to know the results, or should I talk to someone else in the family?"', q: 1, feedback: 'Offers control but frames it oddly; parents of a minor are the decision-makers and need the information.', reply: '"Of course we want to know."' },
      { text: '"I have the results. How would you like me to go through them: the big picture first, or all the details?"', q: 2, feedback: 'Invitation: ask how much information they want and in what form.', reply: 'Ana: "Big picture first. Then details."' },
    ],
  },
  {
    key: 'K', letter: 'K', name: 'Knowledge', prompt: 'Giving the news:',
    options: [
      { text: '"The flow cytometry shows a precursor B-cell lymphoblastic population consistent with B-ALL."', q: 0, feedback: 'Jargon blocks understanding. Use plain language, small chunks, and check understanding.', reply: 'Luis: "Is that... is that good or bad?"' },
      { text: '"The results show a blood disorder that needs treatment."', q: 1, feedback: 'Euphemism: parents may not realize it is cancer. Name the diagnosis.', reply: 'Luis: "What kind of disorder? Is it cancer?"' },
      { text: '"It\'s leukemia, but don\'t worry, it\'s the good kind of cancer and almost everyone is cured."', q: 0, feedback: 'Premature reassurance and overpromising. Offer honest hope later, in the strategy step.', reply: 'Ana: "Almost everyone? What about the rest?"' },
      { text: '"I\'m sorry, I have some serious news. The test shows Mateo has leukemia, a cancer of the blood." Then pause.', q: 2, feedback: 'Signal that bad news is coming, say the word plainly, skip jargon, then stop and let it land.', reply: 'Ana covers her mouth. Luis stares at the floor. Silence.' },
    ],
  },
  {
    key: 'E', letter: 'E', name: 'Emotions', prompt: 'Ana begins to cry: "This can\'t be happening. He was fine last month." You:',
    options: [
      { text: '"The good news is that treatment for this is very effective."', q: 0, feedback: 'Answering emotion with data (premature reassurance) blocks the emotion; she cannot hear facts yet.', reply: 'Ana keeps crying; Luis looks away.' },
      { text: '"I understand exactly how you feel."', q: 1, nurse: 'U', feedback: 'Well meant, but it overclaims. Understanding statements acknowledge; they do not claim to know the experience.', reply: 'Luis, quietly: "You can\'t."' },
      { text: 'Wait in silence, then: "This is a terrible shock. Nobody expects to hear this about their child."', q: 2, nurse: 'N', feedback: 'Empathic response: notice the emotion, name it, link it to its cause (NURSE: Naming). Silence first.', reply: 'Ana nods, wiping tears. "Thank you. Okay."' },
      { text: '"We will be with you and Mateo through every step of this."', q: 2, nurse: 'S', feedback: 'NURSE: Supporting. A statement of nonabandonment answers fear.', reply: 'Luis exhales. "Okay. What happens now?"' },
    ],
  },
  {
    key: 'S2', letter: 'S', name: 'Strategy and summary', prompt: 'They are ready to hear the plan. You:',
    options: [
      { text: '"Chemotherapy starts tomorrow. Any questions?" Then stand up.', q: 1, feedback: 'A plan, but no summary, no check of understanding, no follow-up time.', reply: '"I... I guess not," says Ana.' },
      { text: 'Summarize, outline the next 24-48 hours, ask "What questions do you have?", have them say the plan back in their own words, and set the next meeting time.', q: 2, feedback: 'Strategy and summary: a shared plan, teach-back, clear follow-up.', reply: 'Ana repeats the plan back accurately and asks about school.' },
      { text: 'Hand them a 30-page leukemia binder and say the oncologist will explain the rest tomorrow.', q: 0, feedback: 'Information dump plus abandonment. Plan together and say when you will be back.', reply: 'Luis flips pages without reading.' },
    ],
  },
];
export interface SpikesScore { total: number; max: number; pct: number; perStage: number[]; weakest: string | null }
export function spikesScore(choices: number[]): SpikesScore {
  const perStage: number[] = SPIKES.map((st, i): number => (choices[i] === undefined || choices[i] < 0 ? 0 : st.options[choices[i]].q));
  const total = perStage.reduce((a, b) => a + b, 0);
  const max = SPIKES.length * 2;
  const low = perStage.map((v, i) => [v, i] as const).filter(([v]) => v < 2).sort((a, b) => a[0] - b[0]);
  return { total, max, pct: Math.round((100 * total) / max), perStage, weakest: low.length ? SPIKES[low[0][1]].name : null };
}

/* ───────────── 5. NURSE match */
export type NurseKey = 'N' | 'U' | 'R' | 'S' | 'E';
export const NURSE: { k: NurseKey; label: string; example: string }[] = [
  { k: 'N', label: 'Naming', example: '"It sounds like you are frustrated."' },
  { k: 'U', label: 'Understanding', example: '"This helps me understand what you are thinking."' },
  { k: 'R', label: 'Respecting', example: '"I can see you have really been trying to follow our instructions."' },
  { k: 'S', label: 'Supporting', example: '"I will do my best to make sure you have what you need."' },
  { k: 'E', label: 'Exploring', example: '"Could you say more about what you mean?"' },
];
export interface NurseItem { patient: string; replies: { text: string; type: NurseKey | 'block' }[]; best: number; why: string }
export const NURSE_ITEMS: NurseItem[] = [
  { patient: 'Father of a NICU infant: "Every day someone new tells me something different. Nobody here knows what they\'re doing."', replies: [
    { text: '"Our team is excellent; there\'s no reason to worry."', type: 'block' },
    { text: '"It sounds like you\'re really frustrated by getting mixed messages."', type: 'N' },
    { text: '"Rotations change every week, which is normal."', type: 'block' },
  ], best: 1, why: 'Naming the emotion (frustration) de-escalates; defending the team or explaining the schedule blocks it.' },
  { patient: 'Mother of a child with new type 1 diabetes: "I\'ve been checking his sugar every two hours all night. I haven\'t slept."', replies: [
    { text: '"You\'re clearly working incredibly hard to keep him safe."', type: 'R' },
    { text: '"You need to sleep or you\'ll burn out."', type: 'block' },
    { text: '"Overnight checks aren\'t usually necessary."', type: 'block' },
  ], best: 0, why: 'Respecting statements praise effort and commitment; advice and correction come later.' },
  { patient: 'Teen with cystic fibrosis: "What\'s the point of doing all these treatments?"', replies: [
    { text: '"Because they keep your lungs healthy."', type: 'block' },
    { text: '"Lots of teens feel that way; it will pass."', type: 'block' },
    { text: '"Can you tell me more about what\'s making you feel that way?"', type: 'E' },
  ], best: 2, why: 'Exploring opens the door: the statement may signal depression, burnout, or a specific barrier.' },
  { patient: 'Daughter of a dying patient: "I\'m scared you\'re all going to give up on him."', replies: [
    { text: '"We never give up on anyone."', type: 'block' },
    { text: '"Whatever happens, we will keep caring for him and for you."', type: 'S' },
    { text: '"Let\'s talk about code status."', type: 'block' },
  ], best: 1, why: 'Supporting (nonabandonment) answers the fear honestly; a blanket promise is untrue, and pivoting to code status ignores the emotion.' },
  { patient: 'Patient after a missed diagnosis: "So you\'re telling me this could have been caught six months ago."', replies: [
    { text: '"Hindsight is twenty-twenty."', type: 'block' },
    { text: '"That was a different doctor, not me."', type: 'block' },
    { text: '"From what you\'re saying, I can see why you\'d feel let down."', type: 'U' },
  ], best: 2, why: 'An understanding statement acknowledges without claiming to know the experience; minimizing or blaming a colleague destroys trust.' },
  { patient: 'Grandmother raising a toddler with asthma: "I\'m doing everything you said and he keeps ending up here."', replies: [
    { text: '"I can see how hard you\'ve been trying to follow the plan."', type: 'R' },
    { text: '"Are you sure you\'re using the spacer every time?"', type: 'block' },
    { text: '"Asthma can be unpredictable."', type: 'block' },
  ], best: 0, why: 'Respect first; the spacer check (show-me) follows once she feels heard.' },
];
export function nurseScore(picks: number[], labels: (NurseKey | null)[]): { best: number; labeled: number; total: number } {
  let best = 0; let labeled = 0;
  NURSE_ITEMS.forEach((it, i) => {
    if (picks[i] === it.best) best++;
    if (labels[i] && labels[i] === it.replies[it.best].type) labeled++;
  });
  return { best, labeled, total: NURSE_ITEMS.length };
}

/* ───────────── 6. Shared decision making (three-talk) */
export type Talk = 'team' | 'option' | 'decision';
export interface SdmLine { id: string; talk: Talk | 'hazard'; text: string; task: string }
export const SDM_LINES: SdmLine[] = [
  { id: 'l1', talk: 'team', task: 'Choices exist', text: '"There is more than one reasonable way to handle Zoe\'s ear infection, and the choice depends on what matters to you."' },
  { id: 'h1', talk: 'hazard', task: 'Directive, no choice offered', text: '"Most parents just want the antibiotic, so I\'ll send it in."' },
  { id: 'l2', talk: 'team', task: 'Provide support', text: '"We\'ll work through this together; you won\'t be deciding alone."' },
  { id: 'l3', talk: 'team', task: 'Identify goals', text: '"What matters most to you over the next few days?"' },
  { id: 'l4', talk: 'option', task: 'List options', text: '"The options are starting amoxicillin now, or watching closely with pain medicine and starting antibiotics if she is not better in 2-3 days."' },
  { id: 'h2', talk: 'hazard', task: 'Yes/no comprehension check', text: '"Does that make sense?"' },
  { id: 'l5', talk: 'option', task: 'Compare harms and benefits', text: '"Here is how the two options compare on pain relief, side effects and follow-up." (show the option grid)' },
  { id: 'l6', talk: 'option', task: 'Check understanding (teach-back)', text: '"Can you tell me in your own words what we\'d do if she gets worse while we\'re watching?"' },
  { id: 'l7', talk: 'decision', task: 'Elicit preference', text: '"Thinking about what you told me matters most, which option fits best?"' },
  { id: 'h3', talk: 'hazard', task: 'Abandonment', text: '"It\'s your decision; let me know what you pick."' },
  { id: 'l8', talk: 'decision', task: 'Reach decision', text: '"So we\'ll watch closely with ibuprofen, and I\'ll call you Thursday."' },
  { id: 'l9', talk: 'decision', task: 'Offer review', text: '"If anything changes, call us; we can switch plans at any time."' },
];
export interface SdmAudit { present: Record<Talk, number>; need: Record<Talk, number>; missingTasks: string[]; hazards: string[]; score: number; max: number }
export function sdmAudit(selected: string[]): SdmAudit {
  const S = new Set(selected);
  const present: Record<Talk, number> = { team: 0, option: 0, decision: 0 };
  const need: Record<Talk, number> = { team: 0, option: 0, decision: 0 };
  const missingTasks: string[] = []; const hazards: string[] = [];
  for (const l of SDM_LINES) {
    if (l.talk === 'hazard') { if (S.has(l.id)) hazards.push(l.task); continue; }
    need[l.talk]++;
    if (S.has(l.id)) present[l.talk]++; else missingTasks.push(`${l.talk} talk: ${l.task}`);
  }
  const max = need.team + need.option + need.decision;
  const score = Math.max(0, present.team + present.option + present.decision - hazards.length);
  return { present, need, missingTasks, hazards, score, max };
}
export interface GridRow { q: string; antibiotics: string; observe: string }
export const OPTION_GRID: GridRow[] = [
  { q: 'What does it involve?', antibiotics: 'Amoxicillin by mouth for several days, plus pain medicine', observe: 'Pain medicine now; antibiotics only if worse or not better within 48-72 hours' },
  { q: 'What follow-up is needed?', antibiotics: 'Return if not improving', observe: 'A set follow-up (call or visit) must be arranged before leaving' },
  { q: 'Possible downsides?', antibiotics: 'Antibiotic side effects such as diarrhea or rash; adds to resistance', observe: 'May still need antibiotics a few days later' },
  { q: 'Who can choose it?', antibiotics: 'Any child with AOM', observe: 'Nonsevere AOM only (unilateral at 6-23 months, or any nonsevere AOM at 24 months or older) with reliable follow-up' },
];

/* ───────────── 7. Interpreter rules (45 CFR 92.201) */
export type Who = 'qualified' | 'bilingual-staff' | 'untested-clinician' | 'adult-family' | 'minor' | 'untrained-staff';
export type Situation = 'routine' | 'consent' | 'emergency' | 'patient-request';
export const WHO: { id: Who; label: string }[] = [
  { id: 'qualified', label: 'Qualified interpreter (in person, video or phone)' },
  { id: 'bilingual-staff', label: 'Qualified bilingual staff (proficiency verified, designated)' },
  { id: 'untested-clinician', label: 'Clinician with "some" Spanish, never assessed' },
  { id: 'adult-family', label: 'Adult family member or friend' },
  { id: 'minor', label: 'Minor child (e.g., 12-year-old daughter)' },
  { id: 'untrained-staff', label: 'Untrained staff who speak the language' },
];
export const SITUATIONS: { id: Situation; label: string }[] = [
  { id: 'routine', label: 'Routine visit or discharge teaching' },
  { id: 'consent', label: 'Informed consent for surgery' },
  { id: 'emergency', label: 'Emergency with imminent threat; no qualified interpreter immediately available' },
  { id: 'patient-request', label: 'Patient asks in private (via a qualified interpreter) for her adult son to interpret; he agrees' },
];
export type Verdict3 = 'ok' | 'temp' | 'no';
export interface InterpVerdict { v: Verdict3; title: string; why: string }
export function interpreterVerdict(who: Who, sit: Situation): InterpVerdict {
  if (who === 'qualified') return { v: 'ok', title: 'Allowed: the standard', why: 'A qualified interpreter (demonstrated proficiency, accurate and impartial, bound by confidentiality) is what 92.201(c) requires whenever interpretation is needed. Remote video or audio counts if it meets the quality standards.' };
  if (who === 'bilingual-staff') return { v: 'ok', title: 'Allowed for direct communication', why: 'Qualified bilingual staff, designated and proficiency-verified, may speak directly with the patient in the patient\'s language. That does not make them qualified to interpret between others.' };
  if (who === 'untested-clinician' || who === 'untrained-staff') return { v: 'no', title: 'Not allowed', why: 'Covered entities may not rely on staff other than qualified interpreters, qualified translators, or qualified bilingual staff. "Some Spanish" invites false fluency and omissions.' };
  if (who === 'minor') {
    if (sit === 'emergency') return { v: 'temp', title: 'Temporary only', why: 'A minor child may interpret only as a temporary measure in an emergency involving an imminent threat to safety or welfare when no qualified interpreter is immediately available. Switch to a qualified interpreter as soon as one is reachable.' };
    return { v: 'no', title: 'Not allowed', why: 'Outside an emergency with imminent threat and no qualified interpreter available, a minor child may not be relied on to interpret, even if the patient asks.' };
  }
  if (sit === 'emergency') return { v: 'temp', title: 'Temporary only', why: 'An accompanying adult may interpret as a temporary measure in an emergency with imminent threat when no qualified interpreter is immediately available.' };
  if (sit === 'patient-request') return { v: 'temp', title: 'Allowed with conditions', why: 'Only if the patient asks in private, with a qualified interpreter present; the adult agrees; the request and agreement are documented; and relying on the adult is appropriate. Keep the qualified interpreter available.' };
  return { v: 'no', title: 'Not allowed', why: 'A covered entity may not require a patient to bring an interpreter, or rely on an accompanying adult, outside an emergency or the patient\'s documented private request.' };
}

/* ───────────── 8. Disclosure builder */
export interface DisclosureEl { id: string; label: string; good: boolean; detail: string; model?: string }
export const DISCLOSURE_ELEMENTS: DisclosureEl[] = [
  { id: 'facts', label: 'State what happened, plainly', good: true, detail: 'AMA 8.6: disclose the error. Give the facts known now.', model: '"I need to talk with you about something that went wrong. Last night Amara received ten times the intended dose of morphine because of a calculation error."' },
  { id: 'harm', label: 'Explain the harm and what it means', good: true, detail: 'AMA 8.6: the nature of the harm, and what it means for her care.', model: '"Her breathing slowed, and she needed naloxone and a short stay in the PICU. She is breathing on her own now and we expect her to recover fully, but we are watching her closely."' },
  { id: 'apology', label: 'Express regret and apologize', good: true, detail: 'AMA 8.6: acknowledge the error and express compassionate concern; patients want an apology (Gallagher 2003).', model: '"I am so sorry. This should not have happened to Amara, or to you."' },
  { id: 'now', label: 'Say what is being done now', good: true, detail: 'Mitigation and continuity of care.', model: '"She is on continuous monitoring, and I will check on her myself every few hours today."' },
  { id: 'prevent', label: 'Describe prevention steps', good: true, detail: 'AMA 8.6: explain what is being done to prevent a recurrence.', model: '"We are reviewing exactly how this happened, and the unit has already added a second independent check for opioid doses."' },
  { id: 'follow', label: 'Give a contact and follow-up', good: true, detail: 'CANDOR: ongoing communication from a named person; share findings when the review is done.', model: '"Here is my number. I will meet with you again when the review is finished and tell you what we found."' },
  { id: 'speculate', label: 'Guess at causes before the review', good: false, detail: 'Give the facts known now and promise to share findings. Guesses change and erode trust.' },
  { id: 'blame', label: 'Blame the nurse or pharmacist', good: false, detail: 'Errors are system events; blaming colleagues is usually inaccurate and destroys trust.' },
  { id: 'minimize', label: '"There was a minor issue with her medication"', good: false, detail: 'Euphemism hides the error; patients want to hear plainly that an error occurred.' },
  { id: 'legal', label: '"Talk to risk management; I can\'t discuss it"', good: false, detail: 'Concern about legal liability should not affect honesty (AMA 8.6).' },
];
export const IDEAL_ORDER = ['facts', 'harm', 'apology', 'now', 'prevent', 'follow'];
export interface DisclosureScore { score: number; max: number; missing: string[]; hazards: string[]; orderOk: boolean; inversions: number }
/** 2 points per core element present, 1 bonus point for a sound order, minus 2 per hazard. */
export function disclosureScore(seq: string[]): DisclosureScore {
  const present = IDEAL_ORDER.filter((id) => seq.includes(id));
  const missing = IDEAL_ORDER.filter((id) => !seq.includes(id));
  const hazards = seq.filter((id) => DISCLOSURE_ELEMENTS.some((e) => e.id === id && !e.good));
  const order = seq.filter((id) => IDEAL_ORDER.includes(id)).map((id) => IDEAL_ORDER.indexOf(id));
  let inversions = 0;
  for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) if (order[i] > order[j]) inversions++;
  // facts first, follow-up last, at most one swap in between
  const orderOk = missing.length === 0 && inversions <= 1 && order[0] === 0 && order[order.length - 1] === 5;
  const max = IDEAL_ORDER.length * 2 + 1;
  const score = Math.max(0, present.length * 2 + (orderOk ? 1 : 0) - hazards.length * 2);
  return { score, max, missing, hazards, orderOk, inversions };
}

/* ───────────── 9. CANDOR timeline */
/** Business days to calendar days, assuming 5 business days per 7 calendar days (no holidays). */
export const businessToCalendarDays = (bd: number) => Math.round((bd / 5) * 7);
export interface CandorMark { h: number; label: string; short: string; detail: string; src: string[] }
export const CANDOR_MARKS: CandorMark[] = [
  { h: 0, short: '0', label: 'Event identified', detail: 'Someone recognizes harm and reports it (verbal report, hotline, electronic report). Care for the patient first; secure equipment and evidence.', src: ['fd-candor-m1', 'fd-candor-m4'] },
  { h: 0.5, short: '30 min', label: 'Response team activated', detail: 'CANDOR system activation begins within 30 minutes of identification: response team, communication lead, risk management.', src: ['fd-candor-m1'] },
  { h: 1, short: '60 min', label: 'Initial disclosure', detail: 'Response and disclosure begins within 60 minutes: a trained communicator talks with the patient and family. Care for the Caregiver starts as part of this component.', src: ['fd-candor-m1', 'fd-candor-m4', 'fd-candor-m6'] },
  { h: 72, short: '72 h', label: 'Investigation underway', detail: 'Interviews and record review begin within 72 hours; the bill is held and the liability carrier notified.', src: ['fd-candor-m1'] },
  { h: businessToCalendarDays(30) * 24, short: '30-45 bd', label: 'Causal analysis', detail: 'Within 30-45 business days the core team determines causal factors and whether the standard of care was met (about 6-9 calendar weeks).', src: ['fd-candor-m1'] },
  { h: (businessToCalendarDays(45) + 7) * 24, short: 'after', label: 'Findings shared and resolution', detail: 'Share findings and the action plan with the patient and family; discuss prevention; offer compensation when appropriate. Resolution comes only after analysis is complete.', src: ['fd-candor-m1'] },
];
/** Index of the last milestone reached at time h (hours since identification). */
export function candorPhase(h: number): number {
  let k = 0;
  CANDOR_MARKS.forEach((m, i) => { if (h >= m.h) k = i; });
  return k;
}
/** Map hours (0..maxH) onto 0..1 on a log scale so minutes and weeks both show. */
export function timeScale(h: number, maxH: number): number {
  return Math.log10(1 + h * 4) / Math.log10(1 + maxH * 4);
}

/* ───────────── self-tests (hand-worked) */
const idx = (p: Principle) => PRINCIPLES.indexOf(p);
const sc = (id: string) => COMPASS_SCENARIOS.find((s) => s.id === id)!;
const v3 = (v: Verdict3) => ['no', 'temp', 'ok'].indexOf(v);
export const TESTS: SelfTest[] = [
  // capacitated transfusion refusal → autonomy (index 0)
  ['compass: capacitated refusal → autonomy (index)', idx(compass(sc('transfusion'), sc('transfusion').facts).governs), 0, 0],
  // same patient with capacity off (emergency on) → beneficence (1)
  ['compass: no capacity + emergency → beneficence (index)', idx(compass(sc('transfusion'), { ...sc('transfusion').facts, capacity: false }).governs), 1, 0],
  // TB refusal with harm to others → nonmaleficence (2)
  ['compass: harm to others → nonmaleficence (index)', idx(compass(sc('tb'), sc('tb').facts).governs), 2, 0],
  // last ventilator under scarcity → justice (3)
  ['compass: scarce ventilator → justice (index)', idx(compass(sc('vent'), sc('vent').facts).governs), 3, 0],
  // all best SPIKES choices: 6 stages × 2 = 12
  ['spikes: all best choices total', spikesScore(SPIKES.map((s) => s.options.findIndex((o) => o.q === 2))).total, 12, 0],
  // all poorest choices: 0
  ['spikes: all poorest choices total', spikesScore(SPIKES.map((s) => s.options.findIndex((o) => o.q === 0))).total, 0, 0],
  // ideal disclosure: 6 × 2 + 1 = 13
  ['disclosure: ideal sequence score', disclosureScore(IDEAL_ORDER).score, 13, 0],
  // ideal plus blame: 13 − 2 = 11
  ['disclosure: ideal + blame score', disclosureScore([...IDEAL_ORDER, 'blame']).score, 11, 0],
  // apology before facts: all six present (12) but facts not first → no bonus = 12
  ['disclosure: apology first loses order bonus', disclosureScore(['apology', 'facts', 'harm', 'now', 'prevent', 'follow']).score, 12, 0],
  // minor child, routine → not allowed (0 = no, 1 = conditional, 2 = ok)
  ['interpreter: minor child routine → no (code)', v3(interpreterVerdict('minor', 'routine').v), 0, 0],
  ['interpreter: adult on private request → conditional (code)', v3(interpreterVerdict('adult-family', 'patient-request').v), 1, 0],
  // 30 business days × 7/5 = 42 calendar days
  ['candor: 30 business days in calendar days', businessToCalendarDays(30), 42, 0],
  // 45 min: activation (index 1) reached, disclosure (index 2) not yet
  ['candor: milestone index at 45 min', candorPhase(0.75), 1, 0],
  // 96 h: past 72 h investigation start (index 3)
  ['candor: milestone index at 4 days', candorPhase(96), 3, 0],
  // facts clear, meeting held, conflict persists, not suffering-driven → ethics consult (4)
  ['escalate: persistent values conflict → ethics consult (rung)', escalate({ emergency: false, factsClear: true, meetingHeld: true, sufferingDriven: false, persistsAfterMeeting: true, surrogateAbuse: false }), 4, 0],
  ['escalate: unclear facts → clarify facts (rung)', escalate({ emergency: false, factsClear: false, meetingHeld: false, sufferingDriven: true, persistsAfterMeeting: true, surrogateAbuse: false }), 1, 0],
  // all 9 good SDM lines, no hazards → 9
  ['sdm: complete three-talk score', sdmAudit(SDM_LINES.filter((l) => l.talk !== 'hazard').map((l) => l.id)).score, 9, 0],
  // PEG case, all 7 key findings ticked: p2-p5 and p4-p8 light; p6-p7 needs nonkey p7 → 2
  ['four-box: PEG all key findings → conflicts lit', fourBoxEval(FOUR_BOX_CASES[0], FOUR_BOX_CASES[0].findings.filter((f) => f.key).map((f) => f.id)).lit.length, 2, 0],
];
