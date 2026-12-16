import type { Domain } from './types';
import { DOMAIN as foundations } from './domains/foundations';
import { DOMAIN as decisions } from './domains/decisions';
import { DOMAIN as lifespan } from './domains/lifespan';
import { DOMAIN as law } from './domains/law';
import { DOMAIN as profession } from './domains/profession';
import { DOMAIN as safetyA } from './domains/safetyA';
import { DOMAIN as safetyB } from './domains/safetyB';
import { CORE_SOURCES, CORE_NOT_CONFIRMED } from './coreSources';

export const DOMAINS: Domain[] = [foundations, decisions, lifespan, law, profession, safetyA, safetyB];
export const ALL_SOURCES = [...CORE_SOURCES, ...DOMAINS.flatMap((d) => d.sources)];
export const ALL_NOT_CONFIRMED = [...CORE_NOT_CONFIRMED, ...DOMAINS.flatMap((d) => d.notConfirmed)];
