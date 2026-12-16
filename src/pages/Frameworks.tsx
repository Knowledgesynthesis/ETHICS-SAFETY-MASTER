import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Cite } from '@/components/ui/Cite';
import { useProgress } from '@/store/progress';

interface Fw { name: string; when: string; steps: string[]; src: string[]; topic: string; topicName: string }
const GROUPS: { title: string; items: Fw[] }[] = [
  {
    title: 'Reasoning and talking',
    items: [
      { name: 'Four topics (Jonsen)', when: 'Sorting the facts of a hard case', steps: ['Medical indications', 'Patient preferences', 'Quality of life', 'Contextual features'], src: ['fd-jonsen', 'fd-uw-4box'], topic: 'principles', topicName: 'Principles' },
      { name: 'SPIKES', when: 'Breaking bad news', steps: ['Setting', 'Perception', 'Invitation', 'Knowledge', 'Emotions', 'Strategy and summary'], src: ['fd-baile'], topic: 'communication', topicName: 'Hard conversations' },
      { name: 'NURSE', when: 'Responding to emotion before adding facts', steps: ['Naming', 'Understanding', 'Respecting', 'Supporting', 'Exploring'], src: ['fd-vitaltalk'], topic: 'communication', topicName: 'Hard conversations' },
      { name: 'Three-talk model', when: 'More than one reasonable option', steps: ['Team talk', 'Option talk', 'Decision talk'], src: ['fd-elwyn'], topic: 'communication', topicName: 'Hard conversations' },
      { name: 'CANDOR clocks', when: 'After harm from care', steps: ['Activate the response within 30 min', 'Begin disclosure within 60 min', 'Start the investigation within 72 h', 'Causal analysis in 30-45 business days', 'Resolution: prevention, compensation when appropriate'], src: ['fd-candor-m1'], topic: 'disclosure', topicName: 'Error disclosure' },
    ],
  },
  {
    title: 'Who decides',
    items: [
      { name: 'Valid consent', when: 'Before any intervention', steps: ['Capacity for this decision', 'Disclosure: diagnosis, intervention, risks, benefits, alternatives incl. none', 'Understanding (teach-back)', 'Voluntariness', 'Authorization'], src: ['dc-ama-211', 'dc-canterbury'], topic: 'consent', topicName: 'Informed consent' },
      { name: 'Capacity: four abilities', when: 'Any doubt about a decision', steps: ['Communicate a choice', 'Understand the information', 'Appreciate the situation for oneself', 'Reason about the options'], src: ['dc-appelbaum2007'], topic: 'capacity', topicName: 'Capacity' },
      { name: 'Emergency exception', when: 'No one can consent in time', steps: ['The decision is urgent', 'The patient cannot take part', 'No surrogate is available', 'Inform at the earliest opportunity'], src: ['fd-ama-2-1-1'], topic: 'principles', topicName: 'Principles' },
      { name: 'Surrogate standards', when: 'The patient lacks capacity', steps: ['Substituted judgment: decide as the patient would, from known wishes and values', 'Best interests: only when those wishes cannot be known or inferred'], src: ['dc-ama-212'], topic: 'surrogates', topicName: 'Advance directives and surrogates' },
      { name: 'Double effect', when: 'A treatment may hasten death', steps: ['The act itself is good or neutral', 'Only the good effect is intended', 'The good is not achieved by means of the bad', 'Proportionate reason'], src: ['ls-sep-de', 'ls-quill-de-1997'], topic: 'endoflife', topicName: 'End of life' },
    ],
  },
  {
    title: 'Privacy and the law',
    items: [
      { name: 'Family at the bedside (HIPAA 164.510(b))', when: 'Relatives or friends ask', steps: ['Capable patient: agreement, a chance to object, or a reasonable inference of no objection', 'Incapacitated or absent: best-interest professional judgment', 'Share only what bears on their involvement'], src: ['lw-164-510'], topic: 'confidentiality', topicName: 'Confidentiality' },
      { name: 'Duty to protect', when: 'A patient threatens someone', steps: ['Serious threat of physical violence', 'Reasonably identifiable victim', 'Act: warn, notify police, hospitalize or intensify treatment (state law decides which)'], src: ['lw-tarasoff76', 'lw-ncsl-dtw'], topic: 'reporting', topicName: 'Mandatory reporting' },
      { name: 'Belmont', when: 'Judging a study', steps: ['Respect for persons → informed consent', 'Beneficence → risk-benefit assessment', 'Justice → fair subject selection'], src: ['pr-belmont'], topic: 'research', topicName: 'Research ethics' },
    ],
  },
  {
    title: 'Safety and quality',
    items: [
      { name: 'Just culture', when: 'Judging a person after an event', steps: ['Human error → console, fix the system', 'At-risk behavior → coach, remove the reward for the shortcut', 'Reckless behavior → remedial or disciplinary action', 'Judge the choice, not the outcome'], src: ['sa-ismp-justculture'], topic: 'safety-science', topicName: 'Safety science' },
      { name: 'RCA2 action hierarchy', when: 'Choosing fixes after an RCA', steps: ['Stronger: forcing functions, physical changes, simplification, standardization', 'Intermediate: checklists and cognitive aids, redundancy, software enhancements', 'Weaker: double checks, warnings, new policy, training'], src: ['sa-rca2'], topic: 'rca', topicName: 'Root cause analysis' },
      { name: 'Model for Improvement', when: 'Starting a QI project', steps: ['What are we trying to accomplish?', 'How will we know a change is an improvement?', 'What change can we make?', 'Test it with PDSA cycles'], src: ['sa-ihi-mfi'], topic: 'qi', topicName: 'Quality improvement' },
      { name: 'Run chart rules', when: 'Reading a QI chart', steps: ['Shift: ≥6 points on one side of the median', 'Trend: ≥5 points all up or all down', 'Too few or too many runs', 'Astronomical point'], src: ['sa-perla2011'], topic: 'qi', topicName: 'Quality improvement' },
      { name: 'I-PASS', when: 'Every handoff', steps: ['Illness severity', 'Patient summary', 'Action list', 'Situation awareness and contingency plans', 'Synthesis by receiver'], src: ['sb-starmer2014', 'sb-teamstepps-pg'], topic: 'teamwork', topicName: 'Teams and handoffs' },
      { name: 'SBAR', when: 'Escalating an urgent concern', steps: ['Situation', 'Background', 'Assessment', 'Recommendation'], src: ['sb-teamstepps-pg'], topic: 'teamwork', topicName: 'Teams and handoffs' },
    ],
  },
];

export default function Frameworks() {
  const visit = useProgress((s) => s.visit);
  useEffect(() => visit('frameworks'), [visit]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Frameworks</h1>
        <p className="mt-1 text-muted-foreground">The structures behind most exam answers and real decisions, each linked to its source and to the topic where you can practice it.</p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className="mb-2 text-lg font-semibold">{g.title}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {g.items.map((f) => (
              <div key={f.name} className="flex flex-col rounded-2xl border p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold">{f.name}</h3>
                  <span className="text-xs text-muted-foreground">{f.when}</span>
                </div>
                <ol className="mt-2 flex-1 space-y-1 text-sm">
                  {f.steps.map((s, i) => (
                    <li key={s} className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">{i + 1}</span><span>{s}</span></li>
                  ))}
                </ol>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <Cite ids={f.src} />
                  <Link to={`/learn/${f.topic}`} className="inline-flex items-center gap-1 text-xs font-medium text-primary">{f.topicName} <ArrowRight className="h-3 w-3" /></Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
