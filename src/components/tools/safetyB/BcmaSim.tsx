import { useMemo, useState } from 'react';
import { Cite } from '@/components/ui/Cite';
import { Segmented, Slider, Toggle, Verdict } from '@/components/ui/Controls';
import { bcmaCheck, bcmaOutcome, type BcmaOrder, type BcmaScan } from '@/lib/clinical/safetyB';
import { Frame } from '../Frame';
import { Presets } from './shared';

const ORDER: BcmaOrder = { patient: 'Rosa Delgado', mrn: '40817', drug: 'heparin', dose: 5000, unit: 'units', route: 'SUBQ', due: 540 };
const PATIENTS: Record<string, string> = { '40817': 'Rosa Delgado (ordered)', '40822': 'Ruth Delaney (next bed)' };
const PRODUCTS = [
  { v: 'h5', l: 'Heparin 5,000 units SUBQ', drug: 'heparin', dose: 5000, route: 'SUBQ' },
  { v: 'h10', l: 'Heparin 10,000 units SUBQ', drug: 'heparin', dose: 10000, route: 'SUBQ' },
  { v: 'enox', l: 'Enoxaparin 40 mg SUBQ', drug: 'enoxaparin', dose: 40, route: 'SUBQ' },
] as const;
type Prod = (typeof PRODUCTS)[number]['v'];
interface St { bed: string; band: BcmaScan['wristbandScanned']; prod: Prod; time: number; override: boolean }

const PRESETS: { label: string; v: St }[] = [
  { label: 'Everything right', v: { bed: '40817', band: 'patient', prod: 'h5', time: 545, override: false } },
  { label: 'Wrong patient', v: { bed: '40822', band: 'patient', prod: 'h5', time: 545, override: false } },
  { label: 'Copied label', v: { bed: '40822', band: 'copied', prod: 'h5', time: 545, override: false } },
  { label: 'Wrong dose', v: { bed: '40817', band: 'patient', prod: 'h10', time: 545, override: false } },
  { label: 'Late + override', v: { bed: '40817', band: 'patient', prod: 'h5', time: 690, override: true } },
  { label: 'No wristband scan', v: { bed: '40822', band: 'none', prod: 'h5', time: 545, override: false } },
];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const RIGHT_LABEL = { patient: 'Patient', drug: 'Drug', dose: 'Dose', route: 'Route', time: 'Time' };

export function BcmaSim() {
  const [s, setS] = useState<St>(PRESETS[0].v);
  const [pi, setPi] = useState(0);
  const set = (p: Partial<St>) => { setS({ ...s, ...p }); setPi(-1); };
  const prod = PRODUCTS.find((p) => p.v === s.prod)!;
  const checks = useMemo(() => bcmaCheck(ORDER, { bedsidePatientMrn: s.bed, wristbandScanned: s.band, copiedLabelMrn: ORDER.mrn, drug: prod.drug, dose: prod.dose, route: prod.route, time: s.time, override: s.override }), [s, prod]);
  const out = bcmaOutcome(checks, s.override);
  const col = (v: string) => (v === 'ok' ? 'hsl(150 60% 42%)' : v === 'blind' ? 'hsl(220 10% 55%)' : 'hsl(0 72% 50%)');

  const tone = out.errorReachedPatient ? 'stop' : out.wrong > 0 ? 'ok' : out.given ? 'ok' : 'warn';
  const title = out.errorReachedPatient
    ? out.silent > 0 ? 'Error given, and the scanner never knew' : 'Error given: the alert was overridden'
    : out.wrong > 0 ? 'Scanner caught it before the dose was given' : 'All five rights match: dose given';

  return (
    <Frame id="bcma-sim" title="Bar-code administration at the bedside" sub="Scan the wristband and the drug. See what the system can check, and what a workaround hides." src={['sb-poon2010', 'sb-koppel2008']}>
      <Presets items={PRESETS} active={pi} onPick={(v, i) => { setS(v); setPi(i); }} label="Scenario" />
      <div className="mt-3 rounded-xl bg-muted/50 p-3 text-sm">
        <b>Active order:</b> {ORDER.patient} (MRN {ORDER.mrn}): heparin 5,000 units SUBQ, due {hhmm(ORDER.due)}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Segmented label="Who is actually in the bed" value={s.bed} onChange={(v) => set({ bed: v })} options={Object.entries(PATIENTS).map(([v, l]) => ({ v, l }))} />
        <Segmented label="What gets scanned as the wristband" value={s.band} onChange={(v) => set({ band: v })} options={[{ v: 'patient', l: 'Band on patient' }, { v: 'copied', l: 'Copied label on cart' }, { v: 'none', l: 'Not scanned' }]} />
        <Segmented label="Drug barcode scanned" value={s.prod} onChange={(v) => set({ prod: v })} options={PRODUCTS.map((p) => ({ v: p.v, l: p.l }))} />
        <div className="space-y-2">
          <Slider label="Scan time" value={s.time} min={420} max={720} step={5} onChange={(v) => set({ time: v })} hint={hhmm(s.time)} />
          <Toggle label="Override any alert" hint="Click through warnings and give the dose" on={s.override} onChange={(v) => set({ override: v })} />
        </div>
      </div>

      <svg viewBox="0 0 340 120" className="mt-4 w-full h-auto" role="img" aria-label="For each right, what the scanner reports and what is true at the bedside">
        <text x="0" y="48" fontSize="10" fill="currentColor">Scanner says</text>
        <text x="0" y="98" fontSize="10" fill="currentColor">Bedside truth</text>
        {checks.map((c, i) => {
          const x = 110 + i * 50;
          return (
            <g key={c.right}>
              <text x={x} y="14" fontSize="10" textAnchor="middle" fill="currentColor" fontWeight="600">{RIGHT_LABEL[c.right]}</text>
              <circle cx={x} cy="44" r="13" fill={col(c.systemSays)} fillOpacity=".9" />
              <text x={x} y="48" fontSize="11" textAnchor="middle" fill="white">{c.systemSays === 'ok' ? '✓' : c.systemSays === 'blind' ? '?' : '!'}</text>
              <line x1={x} y1="59" x2={x} y2="79" stroke="hsl(var(--foreground))" strokeOpacity=".25" strokeDasharray="2 2" />
              <circle cx={x} cy="94" r="13" fill={col(c.truth)} fillOpacity=".9" />
              <text x={x} y="98" fontSize="11" textAnchor="middle" fill="white">{c.truth === 'ok' ? '✓' : '✕'}</text>
              {c.truth === 'wrong' && c.systemSays !== 'alert' && <rect x={x - 18} y="27" width="36" height="84" rx="8" fill="none" stroke="hsl(0 72% 50%)" strokeWidth="2" strokeDasharray="4 3" />}
            </g>
          );
        })}
      </svg>

      <div className="mt-2 space-y-2" aria-live="polite">
        <Verdict tone={tone} title={title}>
          {out.wrong === 0 ? 'Right patient, drug, dose, route and time. ' : `${out.wrong} right${out.wrong > 1 ? 's' : ''} wrong at the bedside; scanner alerted on ${out.caught}, silent on ${out.silent}. `}
          {checks.filter((c) => c.truth === 'wrong' || c.systemSays !== 'ok').map((c) => c.note).join(' ')}
        </Verdict>
        <p className="text-sm text-muted-foreground">
          Bar-coding cut nontiming administration errors 41.4% and potential ADEs 50.8% (Poon 2010). Koppel 2008 found 15 workaround types, such as wristbands taped to carts or doorjambs and prescanning several patients’ doses, driven by 31 causes like unreadable bands and failing scanners. Fix the causes, then coach. <Cite ids={['sb-poon2010', 'sb-koppel2008']} />
        </p>
      </div>
    </Frame>
  );
}
