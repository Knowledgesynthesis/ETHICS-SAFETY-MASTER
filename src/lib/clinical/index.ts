import type { SelfTest } from './selftest';
import { TESTS as foundations } from './foundations';
import { TESTS as decisions } from './decisions';
import { TESTS as lifespan } from './lifespan';
import { TESTS as law } from './law';
import { TESTS as profession } from './profession';
import { TESTS as safetyA } from './safetyA';
import { TESTS as safetyB } from './safetyB';

export type { SelfTest };
/** Hand-worked checks every engine must reproduce; run by scripts/check-content.ts before each build. */
export const SELF_TESTS: SelfTest[] = [...foundations, ...decisions, ...lifespan, ...law, ...profession, ...safetyA, ...safetyB];
