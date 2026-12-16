 
import type { ReactElement } from 'react';
import { SwissCheese } from './safetyA/SwissCheese';
import { EventClassifier, JustCulture } from './safetyA/Events';
import { FishboneRca, FiveWhys, FmeaRpn } from './safetyA/Rca';
import { MeasureSorter, PdsaRamp, RunChart } from './safetyA/Qi';

/** Safety science, RCA/FMEA and quality improvement tools. */
export const TOOLS_SAFETYA: Record<string, () => ReactElement> = {
  'swiss-cheese': () => <SwissCheese />,
  'event-classifier': () => <EventClassifier />,
  'just-culture': () => <JustCulture />,
  'fishbone-rca': () => <FishboneRca />,
  'five-whys': () => <FiveWhys />,
  'fmea-rpn': () => <FmeaRpn />,
  'run-chart': () => <RunChart />,
  'pdsa-ramp': () => <PdsaRamp />,
  'measure-sorter': () => <MeasureSorter />,
};
