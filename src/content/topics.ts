import type { Pillar, Topic } from './types';
import { DOMAINS } from './all';

export const PILLARS: Record<Pillar, { name: string; blurb: string; hue: number }> = {
  foundations: { name: 'Ethics and communication', blurb: 'Principles, hard conversations, error disclosure', hue: 215 },
  decisions: { name: 'Who decides', blurb: 'Consent, capacity, surrogates, minors, end of life', hue: 265 },
  law: { name: 'Privacy and the law', blurb: 'HIPAA, reporting duties, EMTALA, holds and restraints', hue: 190 },
  profession: { name: 'Profession, research, public health', blurb: 'Boundaries, conflicts, IRBs, scarce resources', hue: 35 },
  safety: { name: 'Patient safety and quality', blurb: 'Systems, RCA, QI charts, medications, teams', hue: 150 },
};

export const PILLAR_ORDER: Pillar[] = ['foundations', 'decisions', 'law', 'profession', 'safety'];

export const TOPICS: Topic[] = DOMAINS.flatMap((d) => d.topics);
export const TOPIC: Record<string, Topic> = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
