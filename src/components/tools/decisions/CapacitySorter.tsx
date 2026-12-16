import { Sorter } from '../Kit';

const ITEMS = [
  { text: 'Declines a colonoscopy, restates the risk of missing cancer in her own words, and says her sister\'s perforation makes her unwilling.', bucket: 'has', why: 'She understands, appreciates and reasons from her own values. Disagreeing with the doctor is not incapacity.' },
  { text: 'Post-op day 2, inattentive, cannot repeat back anything about the proposed reoperation, and answers change minute to minute.', bucket: 'lacks', why: 'Delirium wiping out understanding and a stable choice: lacks capacity for now. Look for the cause and reassess.' },
  { text: 'Has schizophrenia, accepts that his leg infection could kill him, and explains why he prefers IV antibiotics to amputation.', bucket: 'has', why: 'A psychiatric diagnosis does not remove capacity. He meets all four abilities for this decision.' },
  { text: 'Insists the gangrenous foot "is not hers" and that the X-ray is someone else\'s, so refuses amputation.', bucket: 'lacks', why: 'Appreciation fails: a fixed false belief keeps her from applying the facts to herself in a high-risk refusal.' },
  { text: 'MMSE 22 of 30; nobody has yet asked him about the proposed procedure.', bucket: 'more', why: 'A screening score does not answer the question. In Sessums (2011), MMSE 20-24 had a likelihood ratio near 1. Assess the decision itself.' },
  { text: 'Smells of alcohol, slurring, wants to leave after a head strike while still on anticoagulants.', bucket: 'lacks', why: 'Acute intoxication with a high-risk refusal: he cannot weigh the risk now. Keep him safe and reassess when sober.' },
  { text: 'Speaks only Vietnamese; her son "translates" that she wants to go home.', bucket: 'more', why: 'You have not assessed her yet. Get a qualified medical interpreter before judging capacity.' },
  { text: 'On an involuntary psychiatric hold, calmly refuses a statin and explains he worries about muscle pain.', bucket: 'has', why: 'An involuntary hold is not a finding of incapacity for every decision. A low-risk, well-reasoned refusal shows capacity.' },
  { text: 'Moderate dementia; can say clearly that she wants her daughter to make medical decisions and why.', bucket: 'has', why: 'Capacity is decision-specific. She may lack capacity for complex treatment yet still be able to name a health care agent.' },
  { text: 'Agrees to dialysis, then refuses, then agrees again within an hour, with no explanation for the changes.', bucket: 'lacks', why: 'Cannot express a stable choice. Check for delirium, pain or fear before concluding.' },
  { text: 'Agrees to everything and says "whatever you think, doctor" to a high-risk surgery.', bucket: 'more', why: 'Assent is not evidence of understanding. Ask her to explain the surgery, its risks and alternatives back to you.' },
];

export function CapacitySorter() {
  return (
    <Sorter
      id="capacity-sorter"
      title="Capacity sorter"
      sub="Decide for each patient, for this decision: has capacity, lacks it, or you need more information first."
      src={['dc-appelbaum2007', 'dc-sessums2011', 'dc-okai2007']}
      buckets={[
        { id: 'has', label: 'Has capacity', hue: 150, hint: 'All abilities the decision requires' },
        { id: 'lacks', label: 'Lacks capacity', hue: 0, hint: 'A required ability is missing' },
        { id: 'more', label: 'Need more info', hue: 45, hint: 'Not yet assessed properly' },
      ]}
      items={ITEMS}
    />
  );
}
