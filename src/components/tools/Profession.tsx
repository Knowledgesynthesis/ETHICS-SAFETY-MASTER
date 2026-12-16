 
import type { ReactElement } from 'react';
import { BoundaryTriage, ChartCorrection, ImpairedColleague } from './profession/Boundaries';
import { AuthorshipCheck, OpenPaymentsTool } from './profession/Conflicts';
import { IrbRouter } from './profession/Irb';
import { ResearchTimeline } from './profession/Timeline';
import { RestrictionLadder, TriageSim } from './profession/Justice';

/** Profession tools: boundaries, conflicts of interest, research ethics, public health and scarce resources. */
export const TOOLS_PROFESSION: Record<string, () => ReactElement> = {
  'boundary-triage': () => <BoundaryTriage />,
  'impaired-colleague': () => <ImpairedColleague />,
  'chart-correction': () => <ChartCorrection />,
  'open-payments': () => <OpenPaymentsTool />,
  'authorship-check': () => <AuthorshipCheck />,
  'irb-router': () => <IrbRouter />,
  'research-timeline': () => <ResearchTimeline />,
  'triage-sim': () => <TriageSim />,
  'restriction-ladder': () => <RestrictionLadder />,
};
