 
import type { ReactElement } from 'react';
import { EthicsConsult, FourBox, PrincipleCompass } from './foundations/Principles';
import { InterpreterCheck, NurseMatch, SdmThreeTalk, SpikesSim } from './foundations/Communication';
import { CandorTimeline, DisclosureBuilder } from './foundations/Disclosure';

/** Foundations tools: principles, hard conversations, error disclosure. */
export const TOOLS_FOUNDATIONS: Record<string, () => ReactElement> = {
  'principle-compass': () => <PrincipleCompass />,
  'four-box': () => <FourBox />,
  'ethics-consult': () => <EthicsConsult />,
  'spikes-sim': () => <SpikesSim />,
  'nurse-match': () => <NurseMatch />,
  'sdm-three-talk': () => <SdmThreeTalk />,
  'interpreter-check': () => <InterpreterCheck />,
  'disclosure-builder': () => <DisclosureBuilder />,
  'candor-timeline': () => <CandorTimeline />,
};
