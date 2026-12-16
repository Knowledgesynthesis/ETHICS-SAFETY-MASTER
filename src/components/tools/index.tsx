import type { ReactElement } from 'react';
import { TOOLS_FOUNDATIONS } from './Foundations';
import { TOOLS_DECISIONS } from './Decisions';
import { TOOLS_LIFESPAN } from './Lifespan';
import { TOOLS_LAW } from './Law';
import { TOOLS_PROFESSION } from './Profession';
import { TOOLS_SAFETYA } from './SafetyA';
import { TOOLS_SAFETYB } from './SafetyB';

/** Every interactive tool, by the key topics use. */
export const TOOLS: Record<string, () => ReactElement> = {
  ...TOOLS_FOUNDATIONS, ...TOOLS_DECISIONS, ...TOOLS_LIFESPAN, ...TOOLS_LAW, ...TOOLS_PROFESSION, ...TOOLS_SAFETYA, ...TOOLS_SAFETYB,
};
