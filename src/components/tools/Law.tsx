 
import type { ReactElement } from 'react';
import { HipaaEngine, FamilyDisclosure, SafeHarbor, AccessClock } from './law/Hipaa';
import { ReportRouter, TarasoffWalker } from './law/Reporting';
import { EmtalaWalker, RestraintTimer, MalpracticeElements } from './law/Emergency';

export const TOOLS_LAW: Record<string, () => ReactElement> = {
  'hipaa-engine': () => <HipaaEngine />,
  'family-disclosure': () => <FamilyDisclosure />,
  'safe-harbor': () => <SafeHarbor />,
  'access-clock': () => <AccessClock />,
  'report-router': () => <ReportRouter />,
  'tarasoff-walker': () => <TarasoffWalker />,
  'emtala-walker': () => <EmtalaWalker />,
  'restraint-timer': () => <RestraintTimer />,
  'malpractice-elements': () => <MalpracticeElements />,
};
