 
import type { ReactElement } from 'react';
import { WhoDecides } from './decisions/WhoDecides';
import { CapacityEngine } from './decisions/CapacityEngine';
import { CapacitySorter } from './decisions/CapacitySorter';
import { ConsentElements, ConsentExceptions } from './decisions/ConsentTools';
import { AmaDischarge } from './decisions/AmaDischarge';
import { SurrogateLadder } from './decisions/SurrogateLadder';
import { DirectiveReader } from './decisions/DirectiveReader';

export const TOOLS_DECISIONS: Record<string, () => ReactElement> = {
  'who-decides': () => <WhoDecides />,
  'capacity-engine': () => <CapacityEngine />,
  'capacity-sorter': () => <CapacitySorter />,
  'consent-elements': () => <ConsentElements />,
  'consent-exceptions': () => <ConsentExceptions />,
  'ama-discharge': () => <AmaDischarge />,
  'surrogate-ladder': () => <SurrogateLadder />,
  'directive-reader': () => <DirectiveReader />,
};
