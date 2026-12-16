// Rule engines for the decisions pillar: who decides, capacity sliding scale, consent exceptions,
// consent disclosure gaps, surrogate ladders and advance-directive scope. Pure data + functions, no React.
// Sources for every rule are the dc- ids in src/content/domains/decisions.ts.
import type { SelfTest } from './selftest';

export type Tone = 'ok' | 'warn' | 'stop' | 'info';

/* ───────────────────────── 1. Who decides? */
export type Cap = 'present' | 'absent' | 'uncertain';
export interface WhoInput {
  minor: boolean;
  /** emancipated, or a state minor-consent law covers this service (varies by state) */
  minorSelf: boolean;
  capacity: Cap;
  /** delay to reach a decision-maker would cause serious harm */
  emergency: boolean;
  /** a valid advance directive or portable order covers this exact decision */
  directive: boolean;
  agent: boolean;
  guardian: boolean;
  spouse: boolean;
  children: boolean;
  parents: boolean;
  siblings: boolean;
  friend: boolean;
  /** family members disagree */
  disagree: boolean;
}

export type FlowNode =
  | 'age' | 'm-emerg' | 'm-self' | 'cap' | 'u-emerg' | 'directive' | 'emerg' | 'agent' | 'guardian' | 'statute' | 'tie'
  | 'o-emerg-minor' | 'o-minor' | 'o-parent' | 'o-patient' | 'o-emerg-u' | 'o-assess' | 'o-emerg' | 'o-directive' | 'o-agent' | 'o-guardian'
  | 'o-surrogate' | 'o-tie' | 'o-unrep';

export type Decider =
  | 'patient' | 'minor' | 'parent' | 'emergency' | 'assess' | 'directive' | 'agent' | 'guardian'
  | 'spouse' | 'children' | 'parents' | 'siblings' | 'friend' | 'unrepresented';
export const DECIDERS: Decider[] = ['patient', 'minor', 'parent', 'emergency', 'assess', 'directive', 'agent', 'guardian', 'spouse', 'children', 'parents', 'siblings', 'friend', 'unrepresented'];

export interface WhoResult {
  path: FlowNode[];
  decider: Decider;
  who: string;
  standard: string;
  rule: string;
  next: string;
  tone: Tone;
  src: string[];
  varies: boolean;
}

export const WHO_DEFAULT: WhoInput = {
  minor: false, minorSelf: false, capacity: 'absent', emergency: false, directive: false, agent: false, guardian: false,
  spouse: true, children: true, parents: false, siblings: false, friend: false, disagree: false,
};

const TIERS: { key: 'spouse' | 'children' | 'parents' | 'siblings' | 'friend'; label: string; plural: boolean }[] = [
  { key: 'spouse', label: 'Spouse', plural: false },
  { key: 'children', label: 'Adult children', plural: true },
  { key: 'parents', label: 'Parents', plural: true },
  { key: 'siblings', label: 'Adult siblings', plural: true },
  { key: 'friend', label: 'Close friend', plural: false },
];

export function whoDecides(x: WhoInput): WhoResult {
  const path: FlowNode[] = ['age'];
  if (x.minor) {
    path.push('m-emerg');
    if (x.emergency) {
      path.push('o-emerg-minor');
      return { path, decider: 'emergency', who: 'The treating team, under the emergency exception', standard: 'Implied consent: what a reasonable person would want', rule: 'When a decision is urgent, the patient cannot participate and no surrogate is available, physicians may treat without prior consent and inform the surrogate at the earliest opportunity (AMA Op. 2.1.1).', next: 'Treat now. Do not delay to reach a parent; call them as soon as you can and get consent for ongoing care.', tone: 'warn', src: ['dc-ama-211', 'dc-ama-221'], varies: false };
    }
    path.push('m-self');
    if (x.minorSelf) {
      path.push('o-minor');
      return { path, decider: 'minor', who: 'The minor', standard: 'Informed consent by the minor', rule: 'Emancipated minors, and minors seeking a service that a state minor-consent law covers (for example STI care), consent for themselves. Which services and ages qualify differs by state.', next: 'Confirm the state rule for this service, get the minor\'s informed consent, and protect confidentiality as that law allows.', tone: 'ok', src: ['dc-ama-221'], varies: true };
    }
    path.push('o-parent');
    return { path, decider: 'parent', who: 'Parent or legal guardian', standard: 'Parental permission guided by the child\'s interests, plus the child\'s assent', rule: 'Parents decide for a minor; the more mature the child, the stronger the duty to seek assent, and a child\'s refusal deserves respect unless treatment is essential to preserve life or avert serious, irreversible harm (AMA Op. 2.2.1).', next: 'Get parental permission and the child\'s assent. If parents refuse treatment that would prevent death or serious harm, consult ethics and consider child protective services or a court order.', tone: 'info', src: ['dc-ama-221'], varies: false };
  }
  path.push('cap');
  if (x.capacity === 'present') {
    path.push('o-patient');
    return { path, decider: 'patient', who: 'The patient', standard: 'The patient\'s own informed choice, including refusal', rule: '"Every human being of adult years and sound mind has a right to determine what shall be done with his own body" (Schloendorff, 1914). Relatives, agents and directives do not override a patient who has capacity (AMA Op. 5.2).', next: 'Disclose, check understanding, and honor the decision even if it is a refusal. An emergency does not move the decision away from a capable patient.', tone: 'ok', src: ['dc-schloendorff', 'dc-ama-211', 'dc-ama-52'], varies: false };
  }
  if (x.capacity === 'uncertain') {
    path.push('u-emerg');
    if (x.emergency) {
      path.push('o-emerg-u');
      return { path, decider: 'emergency', who: 'The treating team, under the emergency exception', standard: 'Implied consent', rule: 'An urgent decision, a patient who cannot participate and no available surrogate allow treatment without prior consent (AMA Op. 2.1.1).', next: 'Stabilize now, then assess capacity formally as soon as the patient can engage, and obtain consent for ongoing care.', tone: 'warn', src: ['dc-ama-211'], varies: false };
    }
    path.push('o-assess');
    return { path, decider: 'assess', who: 'Nobody yet: assess capacity first', standard: 'Four abilities: choice, understanding, appreciation, reasoning', rule: 'Capacity is decision-specific; the treating physician usually assesses it, with psychiatry for hard cases (Appelbaum 2007). Look for reversible causes before declaring incapacity.', next: 'Do a focused capacity assessment for this decision, treat reversible causes (delirium, hypoxia, pain, drugs), use an interpreter, and reassess.', tone: 'info', src: ['dc-appelbaum2007'], varies: false };
  }
  path.push('directive');
  if (x.directive) {
    path.push('o-directive');
    return { path, decider: 'directive', who: x.agent ? 'The directive, applied by the named agent' : 'The patient, through the directive', standard: 'The patient\'s own prior instruction', rule: 'A directive guides care when it applies to the current clinical circumstances (AMA Op. 5.2); a POLST is a portable medical order that EMS and other teams follow.', next: x.emergency ? 'Honor the directive or order now (for example, no CPR under a valid DNR or POLST), and keep providing every treatment it does not refuse.' : 'Confirm the document is valid, unrevoked and on point; if an agent exists, decide with the agent; if the directive and surrogate conflict, call ethics.', tone: 'ok', src: ['dc-ama-52', 'dc-polst2025'], varies: true };
  }
  path.push('emerg');
  if (x.emergency) {
    path.push('o-emerg');
    return { path, decider: 'emergency', who: 'The treating team, under the emergency exception', standard: 'Implied consent', rule: 'Urgent decision, patient unable to participate, no surrogate available: treat without prior consent, then inform the surrogate at the earliest opportunity (AMA Op. 2.1.1). Interventions started this way can be withdrawn later if they conflict with the patient\'s known wishes (AMA Op. 5.2).', next: 'Treat under the emergency exception; do not wait for family. Reach the surrogate as soon as possible.', tone: 'warn', src: ['dc-ama-211', 'dc-ama-52'], varies: false };
  }
  path.push('agent');
  if (x.agent) {
    path.push('o-agent');
    return { path, decider: 'agent', who: 'The health care agent named in the durable power of attorney', standard: 'Substituted judgment; best interests only if the patient\'s wishes cannot be known', rule: 'Physicians should first identify the surrogate the patient designated through a durable power of attorney for health care (AMA Op. 2.1.2). The agent outranks relatives, including a spouse.', next: x.guardian ? 'Work with the agent. Where an agent and a guardian both exist, state law sets priority: under the 2023 uniform act (as enacted in Utah) the agent prevails unless a court orders otherwise.' : 'Give the agent the same disclosure you would give the patient and ask what the patient would have wanted.', tone: 'ok', src: ['dc-ama-212', 'dc-utah-uhcda'], varies: x.guardian };
  }
  path.push('guardian');
  if (x.guardian) {
    path.push('o-guardian');
    return { path, decider: 'guardian', who: 'The court-appointed guardian, within the authority the court granted', standard: 'Substituted judgment, then best interests, within the court order', rule: 'A guardian is appointed by a court and acts within the powers the order grants; some decisions may need separate court approval under state law.', next: 'Check the letters of guardianship for health care authority, then decide with the guardian as you would with the patient.', tone: 'ok', src: ['dc-ama-212', 'dc-utah-uhcda'], varies: true };
  }
  path.push('statute');
  const tier = TIERS.find((t) => x[t.key]);
  if (!tier) {
    path.push('o-unrep');
    return { path, decider: 'unrepresented', who: 'No surrogate: the patient is unrepresented ("unbefriended")', standard: 'Best interests, informed by any evidence of the patient\'s values, through a fair team process', rule: 'AGS (2017): assess capacity, search for unidentified or non-traditional surrogates, and reach decisions by a procedurally fair, team-based process; consult ethics when no surrogate is available (AMA Op. 2.1.2). Legal approaches vary widely by state.', next: 'Search again for anyone who knows the patient, follow the hospital\'s unrepresented-patient policy (ethics review), and petition for a guardian for major or ongoing decisions.', tone: 'warn', src: ['dc-ags2017', 'dc-ama-212', 'dc-pope2015'], varies: true };
  }
  const decider = tier.key as Decider;
  if (x.disagree && tier.plural) {
    path.push('tie', 'o-tie');
    return { path, decider, who: `${tier.label} (highest available class), who disagree`, standard: 'Substituted judgment, then best interests', rule: 'In the 2016 statute survey, 14 states used majority rule among same-class surrogates and 7 required consensus; many statutes are silent (DeMartino 2017). AMA Op. 2.1.2: consult ethics when disagreement about a treatment decision cannot be resolved.', next: 'Hold a family meeting centered on what the patient would want; apply your state\'s tie rule if it has one; consult ethics; court is the last resort.', tone: 'warn', src: ['dc-demartino2017', 'dc-ama-212'], varies: true };
  }
  path.push('o-surrogate');
  return { path, decider, who: `${tier.label}: the highest class available on a typical default-surrogate ladder`, standard: 'Substituted judgment; best interests if wishes are unknown', rule: 'With no agent or guardian, a family member or other intimate associate decides "in keeping with applicable law and policy" (AMA Op. 2.1.2). In 2016, 41 of 51 jurisdictions had default-surrogate statutes, and their ladders differ (DeMartino 2017).', next: x.disagree ? 'Lower-ranked relatives do not override the top class; listen to them, keep the focus on the patient\'s wishes, and call ethics if the conflict persists.' : 'Confirm your state\'s ladder, then decide with the top available class using substituted judgment.', tone: 'ok', src: ['dc-ama-212', 'dc-demartino2017'], varies: true };
}

/* ───────────────────────── 2. Capacity: Drane's sliding scale */
export type Ability = 'choice' | 'understand' | 'appreciate' | 'reason';
export const ABILITIES: { id: Ability; label: string; test: string }[] = [
  { id: 'choice', label: 'Communicate a choice', test: '"Have you decided whether to follow your doctor\'s recommendation?"' },
  { id: 'understand', label: 'Understand the information', test: '"Tell me in your own words what your doctor told you about your condition and the treatment."' },
  { id: 'appreciate', label: 'Appreciate the situation', test: '"What do you believe is wrong with your health now? Do you think this treatment could help you?"' },
  { id: 'reason', label: 'Reason about options', test: '"How did you reach your decision? What makes this option better than the others?"' },
];
export type Rating = 0 | 1 | 2;
export type Ratings = Record<Ability, Rating>;

/** Drane 1984: three standards that rise with the danger of the decision. risk is 0-100. */
export function draneTier(risk: number): 1 | 2 | 3 {
  return risk < 34 ? 1 : risk < 67 ? 2 : 3;
}
export function requiredAbilities(tier: 1 | 2 | 3): Ability[] {
  return tier === 1 ? ['choice'] : tier === 2 ? ['choice', 'understand'] : ['choice', 'understand', 'appreciate', 'reason'];
}
export type CapStatus = 'capable' | 'unclear' | 'lacks';
export interface CapVerdict { tier: 1 | 2 | 3; required: Ability[]; gaps: Ability[]; partial: Ability[]; verdict: CapStatus; evidence: number }
/** Every required ability must be clearly shown (2). Any required ability absent (0) = lacks; only partial = unclear. */
export function capacityVerdict(r: Ratings, risk: number): CapVerdict {
  const tier = draneTier(risk);
  const required = requiredAbilities(tier);
  const gaps = required.filter((a) => r[a] === 0);
  const partial = required.filter((a) => r[a] === 1);
  const evidence = Math.round((ABILITIES.reduce((s, a) => s + r[a.id], 0) / 8) * 100);
  return { tier, required, gaps, partial, verdict: gaps.length ? 'lacks' : partial.length ? 'unclear' : 'capable', evidence };
}

/* ───────────────────────── 3. Consent exceptions */
export interface ExFacts {
  capacity: boolean;
  emergency: boolean;
  surrogate: boolean;
  /** patient asked not to be told */
  waiver: boolean;
  /** physician fears the information itself will harm the patient */
  fearHarm: boolean;
  /** a law compels the intervention (e.g., vaccination order, quarantine) */
  mandate: boolean;
}
export type Ex = 'none' | 'emergency' | 'waiver' | 'privilege' | 'surrogate' | 'mandate';
export const EXS: Ex[] = ['none', 'emergency', 'waiver', 'privilege', 'surrogate', 'mandate'];
export const EX_LABEL: Record<Ex, string> = {
  none: 'None: get informed consent',
  emergency: 'Emergency (implied consent)',
  waiver: 'Waiver by the patient',
  privilege: 'Therapeutic privilege',
  surrogate: 'Incapacity: surrogate consents',
  mandate: 'Legal mandate (public health)',
};
/** Therapeutic privilege is never returned: AMA Op. 2.1.3 rejects withholding without the patient's knowledge or consent outside emergencies with an incapable patient. */
export function whichException(f: ExFacts): Ex {
  if (f.mandate) return 'mandate';
  if (!f.capacity) return f.emergency && !f.surrogate ? 'emergency' : 'surrogate';
  if (f.waiver) return 'waiver';
  return 'none';
}

/* ───────────────────────── 4. Consent disclosure gaps */
export type Standard = 'patient' | 'professional';
export interface ConsentItem { id: string; label: string; core: boolean; material: boolean; customary: boolean; why: string }
/** Items that the chosen standard requires and the clinician left out. Core elements are always required. */
export function consentGaps(items: ConsentItem[], covered: Set<string>, std: Standard): ConsentItem[] {
  return items.filter((i) => !covered.has(i.id) && (i.core || (std === 'patient' ? i.material : i.customary)));
}
export function consentRequired(items: ConsentItem[], std: Standard): number {
  return items.filter((i) => i.core || (std === 'patient' ? i.material : i.customary)).length;
}

/* ───────────────────────── 5. Surrogate ladders */
export type Rel = 'spouse' | 'partner' | 'child' | 'parent' | 'sibling' | 'grand' | 'friend';
export type LadderModel = 'typical' | 'utah' | 'none';
export interface Rung { label: string; rels: Rel[] }
export const LADDERS: Record<LadderModel, { label: string; rungs: Rung[]; tie: 'choose' | 'majority' | 'none'; note: string }> = {
  typical: {
    label: 'Typical statute',
    rungs: [
      { label: 'Spouse', rels: ['spouse'] },
      { label: 'Adult children', rels: ['child'] },
      { label: 'Parents', rels: ['parent'] },
      { label: 'Adult siblings', rels: ['sibling'] },
      { label: 'Other relatives', rels: ['grand'] },
      { label: 'Close friend', rels: ['friend'] },
    ],
    tie: 'choose',
    note: 'In 2016 the 35 states with a hierarchy always put spouse, adult child and parent in the top tiers; 23 allowed a close friend on a low rung; partners were placed very differently (DeMartino 2017). This ladder leaves an unmarried partner off on purpose: check where your state puts one.',
  },
  utah: {
    label: 'Utah (2023 uniform act, eff. 2026)',
    rungs: [
      { label: 'Spouse', rels: ['spouse'] },
      { label: 'Adult child or parent (one class)', rels: ['child', 'parent'] },
      { label: 'Cohabitant', rels: ['partner'] },
      { label: 'Adult sibling', rels: ['sibling'] },
      { label: 'Adult grandchild or grandparent', rels: ['grand'] },
      { label: 'Adult who showed special care and concern', rels: ['friend'] },
    ],
    tie: 'majority',
    note: 'Utah Code 75A-9-111, simplified: an adult the patient identified outside a power of attorney ranks first, and two classes are omitted here. Same-class disagreement: majority of members who communicated views; if evenly split, other law decides (75A-9-112).',
  },
  none: {
    label: 'No default statute',
    rungs: [],
    tie: 'none',
    note: '10 of 51 jurisdictions had no default-surrogate provision in 2016; practice then rests on custom, hospital policy or guardianship (DeMartino 2017).',
  },
};
export interface Member { id: string; rel: Rel; view: 'A' | 'B' }
export interface LadderOutcome { rung: number; members: Member[]; decision: 'A' | 'B' | 'tie' | 'none'; how: string }
export function ladderDecision(model: LadderModel, family: Member[], tieRule: 'majority' | 'consensus'): LadderOutcome {
  const L = LADDERS[model];
  if (!L.rungs.length) return { rung: -1, members: [], decision: 'none', how: 'No statutory ladder: rely on hospital policy and custom (often the closest family by consensus), ethics consultation, or a court-appointed guardian.' };
  const rule = L.tie === 'majority' ? 'majority' : tieRule;
  for (let k = 0; k < L.rungs.length; k++) {
    const members = family.filter((m) => L.rungs[k].rels.includes(m.rel));
    if (!members.length) continue;
    const a = members.filter((m) => m.view === 'A').length;
    const b = members.length - a;
    if (a === 0 || b === 0) return { rung: k, members, decision: a ? 'A' : 'B', how: members.length === 1 ? 'A single surrogate in the top available class decides.' : 'The top available class agrees.' };
    if (rule === 'consensus') return { rung: k, members, decision: 'tie', how: `Consensus rule: ${a} vs ${b} means no decision. Family meeting, ethics consultation, court as last resort.` };
    if (a === b) return { rung: k, members, decision: 'tie', how: `Majority rule, but evenly split (${a}-${b}): seek views of other class members, then ethics or court.` };
    return { rung: k, members, decision: a > b ? 'A' : 'B', how: `Majority rule: ${Math.max(a, b)} of ${members.length} in the top class.` };
  }
  return { rung: -1, members: [], decision: 'none', how: 'Nobody on the ladder is available: the patient is unrepresented. Follow the unrepresented-patient policy and consider guardianship.' };
}

/** Evidence of the patient's wishes (0-3) -> which surrogate standard applies. */
export function surrogateStandard(evidence: number, clearConvincing: boolean, withdrawLST: boolean): { label: string; detail: string; tone: Tone } {
  if (evidence >= 3) return { label: 'Follow the patient\'s own instruction', detail: 'A written or clearly stated wish on point is the strongest evidence; the surrogate applies it.', tone: 'ok' };
  if (evidence === 2) {
    if (clearConvincing && withdrawLST) return { label: 'Substituted judgment, if the evidence is clear and convincing', detail: 'Cruzan (1990) lets a state demand clear and convincing evidence before a surrogate withdraws life-sustaining treatment. Specific, repeated statements may meet it; casual remarks may not.', tone: 'warn' };
    return { label: 'Substituted judgment', detail: 'Specific prior statements: decide as the patient would have decided.', tone: 'ok' };
  }
  if (evidence === 1) {
    if (clearConvincing && withdrawLST) return { label: 'Probably not enough to withdraw in a clear-and-convincing state', detail: 'General values support substituted judgment in most places, but may fall short of a clear-and-convincing standard for stopping life support.', tone: 'stop' };
    return { label: 'Substituted judgment, inferred from values', detail: 'Use the patient\'s values, life story and attitudes toward suffering to infer the choice (AMA Op. 2.1.2).', tone: 'info' };
  }
  return { label: 'Best interests', detail: 'Wishes unknown and not inferable: weigh pain and suffering, the degree and potential for benefit, resulting impairments and quality of life (AMA Op. 2.1.2).', tone: 'info' };
}

/* ───────────────────────── 6. Directive scope */
export type Doc = 'lw' | 'dpoa' | 'polst' | 'dnr' | 'verbal' | 'old';
export type Sit = 'arrest-home' | 'arrest-hosp' | 'pvs' | 'pneumonia' | 'capable';
export type Applies = 0 | 1 | 2; // 0 no, 1 guides only, 2 yes
export interface DirectiveReading { applies: Applies; headline: string; why: string; who: string; varies: boolean }
const R = (applies: Applies, headline: string, why: string, who: string, varies = false): DirectiveReading => ({ applies, headline, why, who, varies });
const TABLE: Record<Exclude<Doc, 'old'>, Record<Exclude<Sit, 'capable'>, DirectiveReading>> = {
  lw: {
    'arrest-home': R(1, 'Guides, but EMS cannot act on it', 'A living will is not a medical order. Paramedics follow protocol and resuscitate unless they see a valid portable order (POLST or out-of-hospital DNR).', 'EMS protocol', true),
    'arrest-hosp': R(1, 'Guides; a DNAR order is needed to stop a code', 'Hospital teams act on orders. Without a written DNAR order the code proceeds; the living will is the evidence for writing one.', 'Attending physician writes the order'),
    pvs: R(2, 'Applies if it names permanent unconsciousness', 'Living wills usually trigger on terminal illness or permanent unconsciousness. If the stated condition is met and the instruction is on point, it controls.', 'Agent or surrogate applies it with the physician', true),
    pneumonia: R(0, 'Does not apply: trigger not met', 'A reversible illness is not the terminal or permanently unconscious state the document describes. Treat, and let the surrogate decide.', 'Surrogate (agent or default)'),
  },
  dpoa: {
    'arrest-home': R(1, 'The agent may speak, but EMS needs an order', 'Field teams rarely can verify or consult an agent during an arrest; without a portable order they resuscitate.', 'EMS protocol', true),
    'arrest-hosp': R(1, 'No time to consult during the code', 'The agent\'s job is to set code status in advance. Mid-arrest, the team follows the current code-status order.', 'Current order; agent for the next decision'),
    pvs: R(2, 'Applies: the agent decides', 'The agent steps in whenever the patient lacks capacity and decides by substituted judgment, then best interests (AMA Op. 2.1.2).', 'Health care agent'),
    pneumonia: R(2, 'Applies while capacity is lost', 'Agent authority starts when the patient cannot decide, even temporarily, and ends when capacity returns.', 'Health care agent'),
  },
  polst: {
    'arrest-home': R(2, 'Applies: EMS follows Section A', 'The National POLST form calls itself "a medical order, not an advance directive". Section A (CPR yes or no) tells field teams what to do.', 'EMS follows the order', true),
    'arrest-hosp': R(2, 'Applies as a medical order', 'Honor it, then convert it to inpatient orders and review it with the patient or surrogate at admission.', 'Attending physician', true),
    pvs: R(1, 'Guides ongoing care, does not settle it', 'Section B (full, selective or comfort-focused) and Section D (feeding tube) frame the choices; the surrogate and any directive guide the decision now.', 'Surrogate with physician'),
    pneumonia: R(2, 'Applies: Section B sets the intensity', 'For example, "selective treatments" aims to restore function while avoiding intensive care when possible.', 'Physician follows; surrogate may revise with the team'),
  },
  dnr: {
    'arrest-home': R(2, 'Applies: no CPR', 'A valid state out-of-hospital DNR form tells EMS not to start CPR.', 'EMS follows the order', true),
    'arrest-hosp': R(1, 'Informs; write an inpatient DNAR order', 'Out-of-hospital forms may not carry over automatically; confirm and write the inpatient order.', 'Attending physician', true),
    pvs: R(0, 'Does not apply: CPR only', 'A DNR order speaks only to resuscitation; withdrawing ventilation is a separate decision for the surrogate.', 'Surrogate'),
    pneumonia: R(0, 'Does not apply: CPR only', 'DNR is not "do not treat". Antibiotics, fluids and other indicated care continue unless separately refused (AMA Op. 5.4).', 'Surrogate for other decisions'),
  },
  verbal: {
    'arrest-home': R(0, 'Not actionable by EMS', 'Field teams cannot act on reported conversations.', 'EMS protocol'),
    'arrest-hosp': R(0, 'Not actionable mid-code', 'Without a DNAR order the team resuscitates; the statements matter for setting code status.', 'Current order'),
    pvs: R(1, 'Evidence for substituted judgment', 'AMA Op. 5.2 recognizes oral directives. Some states require clear and convincing evidence before a surrogate withdraws life support (Cruzan).', 'Surrogate, weighing the evidence', true),
    pneumonia: R(1, 'Evidence for the surrogate', 'Statements about values and treatments help the surrogate decide as the patient would.', 'Surrogate'),
  },
};
export function readDirective(doc: Doc, sit: Sit): DirectiveReading {
  if (sit === 'capable') return R(0, 'Does not apply: the patient decides now', 'A directive "never takes precedence over the contemporaneous wishes" of a patient with capacity (AMA Op. 5.2). Ask the patient.', 'The patient');
  if (doc === 'old') {
    const base = TABLE.lw[sit];
    return { ...base, headline: `${base.headline} (age alone does not void it)`, why: `${base.why} A 15-year-old living will stays valid unless revoked; confirm with the surrogate that it still reflects the patient's values (AMA Op. 5.2).` };
  }
  return TABLE[doc][sit];
}

/* ───────────────────────── Self-tests (hand-worked) */
const W = (patch: Partial<WhoInput>) => whoDecides({ ...WHO_DEFAULT, ...patch });
const D = (d: Decider) => DECIDERS.indexOf(d);
const V = (v: CapStatus) => ['capable', 'unclear', 'lacks'].indexOf(v);
const allTwo: Ratings = { choice: 2, understand: 2, appreciate: 2, reason: 2 };
const fam: Member[] = [{ id: '1', rel: 'child', view: 'A' }, { id: '2', rel: 'parent', view: 'B' }, { id: '3', rel: 'parent', view: 'B' }];
const noEx: ExFacts = { capacity: true, emergency: false, surrogate: false, waiver: false, fearHarm: false, mandate: false };

export const TESTS: SelfTest[] = [
  ['who: capable adult refusing in an emergency -> patient', D(W({ capacity: 'present', emergency: true }).decider), D('patient'), 0],
  ['who: no capacity, emergency, no directive -> emergency exception', D(W({ emergency: true, agent: true }).decider), D('emergency'), 0],
  ['who: no capacity, valid POLST, emergency -> directive', D(W({ emergency: true, directive: true }).decider), D('directive'), 0],
  ['who: named agent outranks spouse', D(W({ agent: true }).decider), D('agent'), 0],
  ['who: spouse + adult children, no agent -> spouse', D(W({}).decider), D('spouse'), 0],
  ['who: only siblings -> siblings', D(W({ spouse: false, children: false, siblings: true }).decider), D('siblings'), 0],
  ['who: nobody available -> unrepresented', D(W({ spouse: false, children: false }).decider), D('unrepresented'), 0],
  ['who: adult children disagree -> tie node on path', W({ spouse: false, disagree: true }).path.includes('tie') ? 1 : 0, 1, 0],
  ['who: minor, not an emergency -> parent', D(W({ minor: true }).decider), D('parent'), 0],
  ['who: path length for a capable adult (age, cap, outcome)', W({ capacity: 'present' }).path.length, 3, 0],
  ['Drane tier at risk 80', draneTier(80), 3, 0],
  ['Drane tier at risk 20', draneTier(20), 1, 0],
  ['abilities required at tier 2', requiredAbilities(2).length, 2, 0],
  ['low-risk consent, only a choice shown -> capable', V(capacityVerdict({ choice: 2, understand: 1, appreciate: 0, reason: 0 }, 20).verdict), V('capable'), 0],
  ['same abilities, high-risk refusal -> lacks', V(capacityVerdict({ choice: 2, understand: 1, appreciate: 0, reason: 0 }, 85).verdict), V('lacks'), 0],
  ['high-risk refusal, appreciation absent -> lacks', V(capacityVerdict({ ...allTwo, appreciate: 0 }, 90).verdict), V('lacks'), 0],
  ['evidence % with all abilities clear', capacityVerdict(allTwo, 50).evidence, 100, 0],
  ['exception: capable patient asks not to know -> waiver', EXS.indexOf(whichException({ ...noEx, waiver: true })), EXS.indexOf('waiver'), 0],
  ['exception: fear of upsetting a capable patient -> none', EXS.indexOf(whichException({ ...noEx, fearHarm: true })), EXS.indexOf('none'), 0],
  ['exception: unconscious, no surrogate, emergency -> emergency', EXS.indexOf(whichException({ ...noEx, capacity: false, emergency: true })), EXS.indexOf('emergency'), 0],
  ['ladder: Utah puts child and 2 parents in one class -> 3 members', ladderDecision('utah', fam, 'majority').members.length, 3, 0],
  ['ladder: typical, same family -> child alone decides (A)', ladderDecision('typical', fam, 'majority').decision === 'A' ? 1 : 0, 1, 0],
  ['ladder: consensus rule, children split 1-2 -> tie', ladderDecision('typical', [{ id: 'a', rel: 'child', view: 'A' }, { id: 'b', rel: 'child', view: 'B' }, { id: 'c', rel: 'child', view: 'B' }], 'consensus').decision === 'tie' ? 1 : 0, 1, 0],
  ['directive: DNR in reversible pneumonia -> does not apply', readDirective('dnr', 'pneumonia').applies, 0, 0],
  ['directive: POLST at a home arrest -> applies', readDirective('polst', 'arrest-home').applies, 2, 0],
  ['directive: any document vs a capable patient -> no', readDirective('dpoa', 'capable').applies, 0, 0],
];
