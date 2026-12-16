 
import type { ReactElement } from 'react';
import { OrderHunt } from './safetyB/OrderHunt';
import { LasaDrill } from './safetyB/LasaDrill';
import { MedRec } from './safetyB/MedRec';
import { BcmaSim } from './safetyB/BcmaSim';
import { AlertFatigue } from './safetyB/AlertFatigue';
import { IpassBuilder } from './safetyB/IpassBuilder';
import { ClosedLoop } from './safetyB/ClosedLoop';
import { SurgicalChecklist } from './safetyB/SurgicalChecklist';
import { ClabsiBundle } from './safetyB/ClabsiBundle';
import { BiasSpotter } from './safetyB/BiasSpotter';
import { ResultLoop } from './safetyB/ResultLoop';

/** safetyB tools: medication safety; teams, handoffs and checklists; diagnostic safety. */
export const TOOLS_SAFETYB: Record<string, () => ReactElement> = {
  'order-hunt': () => <OrderHunt />,
  'lasa-drill': () => <LasaDrill />,
  'med-rec': () => <MedRec />,
  'bcma-sim': () => <BcmaSim />,
  'alert-fatigue': () => <AlertFatigue />,
  'ipass-builder': () => <IpassBuilder />,
  'closed-loop': () => <ClosedLoop />,
  'surgical-checklist': () => <SurgicalChecklist />,
  'clabsi-bundle': () => <ClabsiBundle />,
  'bias-spotter': () => <BiasSpotter />,
  'result-loop': () => <ResultLoop />,
};
