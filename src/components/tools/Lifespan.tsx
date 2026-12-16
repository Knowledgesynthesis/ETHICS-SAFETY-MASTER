 
import type { ReactElement } from 'react';
import { MinorConsentMap, EmancipationCheck, ParentalRefusal, AssentSlider } from './lifespan/Minors';
import { CodeStatusLadder, DoubleEffect, TimeLimitedTrial, MaidMap } from './lifespan/EndOfLife';
import { DncWalker, DonationPath } from './lifespan/Death';

export const TOOLS_LIFESPAN: Record<string, () => ReactElement> = {
  'minor-consent-map': () => <MinorConsentMap />,
  'emancipation-check': () => <EmancipationCheck />,
  'parental-refusal': () => <ParentalRefusal />,
  'assent-slider': () => <AssentSlider />,
  'code-status-ladder': () => <CodeStatusLadder />,
  'double-effect': () => <DoubleEffect />,
  'time-limited-trial': () => <TimeLimitedTrial />,
  'maid-map': () => <MaidMap />,
  'dnc-walker': () => <DncWalker />,
  'donation-path': () => <DonationPath />,
};
