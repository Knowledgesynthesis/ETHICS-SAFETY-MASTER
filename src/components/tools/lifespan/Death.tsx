import { useState } from 'react';
import { Frame, Stat } from '@/components/tools/Frame';
import { Segmented, Slider, Toggle, Verdict, type Tone } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { dncRequirements, apneaTest, phFrom, DBD_STEPS, DCD_STEPS, type ApneaResult, type Who } from '@/lib/clinical/lifespan';
import { Presets, Tick } from './ui';

/* ───────────────────────── 9. Brain death / DNC walker ───────────────────────── */

type DncStep = 'prereq' | 'age' | 'exam' | 'apnea' | 'ancillary';
type AgeBand = 'preterm' | 'infant' | 'child' | 'adult';
const AGE_MONTHS: Record<AgeBand, { months: number; cga: number; l: string }> = {
  preterm: { months: 0, cga: 35, l: 'Newborn, 35 wk CGA' },
  infant: { months: 10, cga: 40, l: 'Infant < 24 mo' },
  child: { months: 72, cga: 40, l: 'Child 2-17 y' },
  adult: { months: 480, cga: 40, l: 'Adult' },
};
const PREREQS = [
  'Known, irreversible catastrophic brain injury explains the coma (imaging consistent)',
  'Core temperature ≥ 36 °C',
  'SBP ≥ 100 or MAP ≥ 75 mm Hg (adults); ≥ 5th percentile for age (children)',
  'Sedatives and paralytics cleared (≥ 5 half-lives; drug levels where available)',
  'No severe metabolic, acid-base or endocrine disturbance that could explain the exam',
  'Observation period after the injury has passed',
];
const EXAM = [
  'Coma: no eye opening or motor response to central and peripheral pain (spinal reflexes may persist)',
  'Pupils fixed (non-reactive) to bright light',
  'No corneal reflex',
  'No oculocephalic reflex (if cervical spine safe)',
  'No oculovestibular reflex to cold caloric testing',
  'No gag or cough reflex',
  'No facial movement to pain; no sucking or rooting in infants',
];
const RESULT_TONE: Record<ApneaResult, Tone> = { positive: 'ok', continue: 'info', abort: 'warn', negative: 'stop' };

type DncPreset = { band: AgeBand; hibi: boolean; baseline: number; rate: number; minutes: number; breath: boolean; sbpLow: boolean; spo2Low: boolean };
const DNC_PRESETS: { label: string; v: DncPreset }[] = [
  { label: 'Adult after cardiac arrest', v: { band: 'adult', hibi: true, baseline: 40, rate: 3, minutes: 8, breath: false, sbpLow: false, spo2Low: false } },
  { label: '18-month-old, head trauma', v: { band: 'infant', hibi: false, baseline: 38, rate: 3, minutes: 9, breath: false, sbpLow: false, spo2Low: false } },
  { label: 'Newborn at 35 weeks', v: { band: 'preterm', hibi: true, baseline: 40, rate: 3, minutes: 0, breath: false, sbpLow: false, spo2Low: false } },
  { label: 'Apnea test, hypotension', v: { band: 'adult', hibi: false, baseline: 42, rate: 3, minutes: 5, breath: false, sbpLow: true, spo2Low: false } },
  { label: 'Breath during apnea test', v: { band: 'adult', hibi: false, baseline: 40, rate: 3, minutes: 4, breath: true, sbpLow: false, spo2Low: false } },
];

function ApneaGraph({ baseline, rate, minutes, hco3 }: { baseline: number; rate: number; minutes: number; hco3: number }) {
  const W = 320; const H = 170; const L = 34; const R = 34; const T = 10; const B = 26;
  const maxMin = 15;
  const x = (m: number) => L + (m / maxMin) * (W - L - R);
  const yC = (p: number) => T + (1 - (p - 30) / (100 - 30)) * (H - T - B);
  const yPh = (v: number) => T + (1 - (v - 6.9) / (7.5 - 6.9)) * (H - T - B);
  const pts = Array.from({ length: maxMin + 1 }, (_, m) => m);
  const co2 = pts.map((m) => `${x(m)},${yC(Math.min(100, baseline + rate * m))}`).join(' ');
  const ph = pts.map((m) => `${x(m)},${yPh(Math.max(6.9, phFrom(baseline + rate * m, hco3)))}`).join(' ');
  const target = Math.max(60, baseline + 20);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`PaCO2 rises from ${baseline} at ${rate} mm Hg per minute; pH falls`}>
      <line x1={L} y1={yC(target)} x2={W - R} y2={yC(target)} stroke="hsl(320 70% 50%)" strokeDasharray="4 3" />
      <text x={W - R - 2} y={yC(target) - 3} textAnchor="end" fontSize={9} fill="hsl(320 70% 45%)">PaCO2 target {target}</text>
      <line x1={L} y1={yPh(7.3)} x2={W - R} y2={yPh(7.3)} stroke="hsl(200 70% 45%)" strokeDasharray="2 3" />
      <text x={L + 2} y={yPh(7.3) + 10} fontSize={9} fill="hsl(200 70% 40%)">pH 7.30</text>
      <polyline points={co2} fill="none" stroke="hsl(320 70% 50%)" strokeWidth={2} opacity={0.35} />
      <polyline points={ph} fill="none" stroke="hsl(200 70% 45%)" strokeWidth={2} opacity={0.35} />
      <polyline points={pts.filter((m) => m <= minutes).map((m) => `${x(m)},${yC(Math.min(100, baseline + rate * m))}`).join(' ')} fill="none" stroke="hsl(320 70% 50%)" strokeWidth={3} />
      <polyline points={pts.filter((m) => m <= minutes).map((m) => `${x(m)},${yPh(Math.max(6.9, phFrom(baseline + rate * m, hco3)))}`).join(' ')} fill="none" stroke="hsl(200 70% 45%)" strokeWidth={3} />
      <rect x={x(8)} y={T} width={x(10) - x(8)} height={H - T - B} fill="currentColor" opacity={0.06} />
      <text x={(x(8) + x(10)) / 2} y={T + 9} textAnchor="middle" fontSize={8} fill="currentColor" opacity={0.7}>1st ABG</text>
      <line x1={x(minutes)} y1={T} x2={x(minutes)} y2={H - B} stroke="currentColor" opacity={0.5} />
      <circle cx={x(minutes)} cy={yC(Math.min(100, baseline + rate * minutes))} r={4} fill="hsl(320 70% 50%)" />
      <circle cx={x(minutes)} cy={yPh(Math.max(6.9, phFrom(baseline + rate * minutes, hco3)))} r={4} fill="hsl(200 70% 45%)" />
      {[0, 5, 10, 15].map((m) => <text key={m} x={x(m)} y={H - 10} textAnchor="middle" fontSize={9} fill="currentColor">{m}</text>)}
      <text x={(L + W - R) / 2} y={H - 1} textAnchor="middle" fontSize={9} fill="currentColor" opacity={0.7}>minutes off the ventilator</text>
      {[40, 60, 80, 100].map((p) => <text key={p} x={L - 4} y={yC(p) + 3} textAnchor="end" fontSize={9} fill="hsl(320 70% 45%)">{p}</text>)}
      {[7.0, 7.2, 7.4].map((v) => <text key={v} x={W - R + 4} y={yPh(v) + 3} fontSize={9} fill="hsl(200 70% 40%)">{v.toFixed(1)}</text>)}
    </svg>
  );
}

export function DncWalker() {
  const [step, setStep] = useState<DncStep>('prereq');
  const [pre, setPre] = useState<boolean[]>(PREREQS.map(() => true));
  const [exam, setExam] = useState<boolean[]>(EXAM.map(() => true));
  const [band, setBand] = useState<AgeBand>('adult');
  const [hibi, setHibi] = useState(true);
  const [baseline, setBaseline] = useState(40);
  const [rate, setRate] = useState(3);
  const [minutes, setMinutes] = useState(8);
  const [hco3, setHco3] = useState(24);
  const [breath, setBreath] = useState(false);
  const [sbpLow, setSbpLow] = useState(false);
  const [spo2Low, setSpo2Low] = useState(false);
  const a = AGE_MONTHS[band];
  const req = dncRequirements(a.months, a.cga, hibi);
  const ap = apneaTest({ baseline, rate, minutes, hco3, breath, sbpLow, spo2Low });
  const preOk = pre.every(Boolean);
  const examOk = exam.every(Boolean);
  const apply = (v: DncPreset) => {
    setBand(v.band); setHibi(v.hibi); setBaseline(v.baseline); setRate(v.rate); setMinutes(v.minutes); setBreath(v.breath); setSbpLow(v.sbpLow); setSpo2Low(v.spo2Low);
    setPre(PREREQS.map(() => true)); setExam(EXAM.map(() => true));
    setStep(v.band === 'preterm' ? 'age' : v.breath || v.sbpLow ? 'apnea' : 'age');
  };
  const overall: { tone: Tone; t: string } = !req.determinable ? { tone: 'stop', t: 'Cannot be determined at this age' }
    : !preOk ? { tone: 'warn', t: 'Prerequisites not met: correct them before examining' }
      : !examOk ? { tone: 'stop', t: 'A brainstem response is present: not brain dead' }
        : ap.result === 'positive' ? { tone: 'ok', t: req.exams === 2 ? 'Exam 1 consistent with BD/DNC: repeat by a second clinician after 12 h' : 'Meets BD/DNC criteria: death declared at the time the ABG is reported' }
          : ap.result === 'abort' ? { tone: 'warn', t: 'Apnea test incomplete: ancillary test indicated' }
            : ap.result === 'negative' ? { tone: 'stop', t: 'Breathing present: not brain dead' } : { tone: 'info', t: 'Apnea test in progress' };
  return (
    <Frame id="dnc-walker" title="Brain death (death by neurologic criteria) walker" sub="Walk through the 2023 AAN/AAP/CNS/SCCM guideline: prerequisites, age rules, the exam, the apnea test and when an ancillary test is used." src={['ls-greer-2023', 'ls-udda-1980']}>
      <div className="space-y-4">
        <Presets items={DNC_PRESETS} onPick={apply} />
        <Segmented value={step} onChange={setStep} label="Step" options={[
          { v: 'prereq', l: '1 Prerequisites' }, { v: 'age', l: '2 Age rules' }, { v: 'exam', l: '3 Exam' }, { v: 'apnea', l: '4 Apnea test' }, { v: 'ancillary', l: '5 Ancillary' },
        ]} />

        {step === 'prereq' && (
          <div className="grid gap-1.5 fade-in">
            {PREREQS.map((t, i) => <Tick key={t} on={pre[i]} onClick={() => setPre(pre.map((v, j) => (j === i ? !v : v)))} label={t} />)}
            <p className="text-xs text-muted-foreground">If the patient was cooled to ≤ 35.5 °C after cardiac arrest, wait at least 24 h after rewarming. Blood alcohol must be ≤ 80 mg/dL; pentobarbital &lt; 5 µg/mL.</p>
          </div>
        )}

        {step === 'age' && (
          <div className="space-y-3 fade-in">
            <Segmented label="Patient" value={band} onChange={setBand} options={(Object.keys(AGE_MONTHS) as AgeBand[]).map((k) => ({ v: k, l: AGE_MONTHS[k].l }))} />
            {band !== 'infant' && band !== 'preterm' && <Toggle label="Hypoxic-ischemic injury (after cardiac arrest)" on={hibi} onChange={setHibi} />}
            {req.determinable ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Exams" value={req.exams} />
                <Stat label="Examiners" value={req.examiners} />
                <Stat label="Hours between" value={req.intervalH || '-'} />
                <Stat label="Wait after injury" value={req.waitH ? `≥ ${req.waitH} h` : 'none fixed'} />
              </div>
            ) : null}
            <Verdict tone={req.determinable ? 'info' : 'stop'} title={req.determinable ? `${req.apneaTests} apnea test${req.apneaTests > 1 ? 's' : ''}` : 'Not determinable'}>{req.note}{req.exams === 2 && ' Each of the two exams includes its own apnea test.'}</Verdict>
          </div>
        )}

        {step === 'exam' && (
          <div className="grid gap-1.5 fade-in">
            {EXAM.map((t, i) => <Tick key={t} on={exam[i]} onClick={() => setExam(exam.map((v, j) => (j === i ? !v : v)))} label={t} hint={exam[i] ? 'absent (consistent with BD/DNC)' : 'response present'} />)}
          </div>
        )}

        {step === 'apnea' && (
          <div className="space-y-3 fade-in">
            <p className="text-xs text-muted-foreground">Preoxygenate with 100% O2 for ≥ 10 min (PaO2 &gt; 200). Start from PaCO2 35-45 and pH 7.35-7.45. Disconnect, give O2, watch for breaths, and draw the first ABG at 8-10 min.</p>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
              <div className="space-y-2">
                <Slider label="Baseline PaCO2" value={baseline} min={35} max={45} unit=" mm Hg" onChange={setBaseline} />
                <Slider label="Rise per minute" value={rate} min={1} max={5} step={0.5} unit=" mm Hg" onChange={setRate} hint="Typical 2-3; set by the patient's metabolism" />
                <Slider label="Minutes off ventilator" value={minutes} min={0} max={15} onChange={setMinutes} />
                <Slider label="Bicarbonate" value={hco3} min={18} max={32} unit=" mEq/L" onChange={setHco3} />
                <Toggle label="Spontaneous breath seen" on={breath} onChange={setBreath} />
                <Toggle label="SBP < 100 or MAP < 75 despite treatment" on={sbpLow} onChange={setSbpLow} />
                <Toggle label="SpO2 falling below 85%" on={spo2Low} onChange={setSpo2Low} />
              </div>
              <div className="min-w-0">
                <ApneaGraph baseline={baseline} rate={rate} minutes={minutes} hco3={hco3} />
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Stat label="PaCO2 now" value={`${ap.paco2}`} tone="hsl(320 70% 45%)" />
                  <Stat label="pH now" value={ap.ph.toFixed(2)} tone="hsl(200 70% 40%)" />
                </div>
              </div>
            </div>
            <Verdict tone={RESULT_TONE[ap.result]} title={ap.result === 'positive' ? 'Apnea test positive' : ap.result === 'continue' ? 'Keep going' : ap.result === 'abort' ? 'Abort the test' : 'Test stopped: breathing'}>{ap.why}</Verdict>
          </div>
        )}

        {step === 'ancillary' && (
          <div className="grid gap-3 text-sm fade-in sm:grid-cols-2">
            <div className="rounded-xl border p-3">
              <div className="font-medium">Use an ancillary test only when</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                <li>Part of the exam cannot be done (for example, facial trauma)</li>
                <li>The apnea test cannot be done or completed</li>
                <li>A confounder cannot be corrected</li>
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">An ancillary test never replaces the parts of the exam that can be done, and it cannot overrule a present brainstem response.</p>
            </div>
            <div className="rounded-xl border p-3">
              <div className="font-medium">Accepted: blood-flow studies</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                <li>Four-vessel catheter angiography</li>
                <li>Radionuclide perfusion scan</li>
                <li>Transcranial Doppler (adults only)</li>
              </ul>
              <div className="mt-2 font-medium">Not accepted</div>
              <p className="text-xs">EEG, evoked potentials, CT angiography, MR angiography.</p>
            </div>
          </div>
        )}

        <Verdict tone={overall.tone} title={overall.t}>
          Death by neurologic criteria is legal death in every state (UDDA): irreversible cessation of all functions of the entire brain, including the brainstem. Some states require reasonable accommodation of religious or moral objections; <span className="whitespace-nowrap">rules vary by state</span>. <Cite ids={['ls-udda-1980', 'ls-greer-2023']} />
        </Verdict>
      </div>
    </Frame>
  );
}

/* ───────────────────────── 10. Donation pathway ───────────────────────── */

const WHO: Record<Who, { l: string; hue: number }> = {
  team: { l: 'Treating team', hue: 210 },
  opo: { l: 'OPO / recovery team', hue: 320 },
  family: { l: 'Patient or surrogate', hue: 150 },
};
const FIREWALL = [
  { t: 'An OPO coordinator suggests comfort medication doses during withdrawal', bad: true },
  { t: 'The transplant surgeon declares death', bad: true },
  { t: 'The treating physician declares death, then leaves the room', bad: false },
  { t: 'Family decides to withdraw life support before anyone mentions donation', bad: false },
  { t: 'Recovery starts 2 minutes after the heart stops', bad: true },
];

export function DonationPath() {
  const [path, setPath] = useState<'dbd' | 'dcd'>('dcd');
  const steps = path === 'dbd' ? DBD_STEPS : DCD_STEPS;
  const [i, setI] = useState(0);
  const [wait, setWait] = useState(3);
  const [fw, setFw] = useState<number | null>(null);
  const k = Math.min(i, steps.length - 1);
  const s = steps[k];
  const W = 340; const gap = W / steps.length;
  return (
    <Frame id="donation-path" title="Organ donation: DBD vs DCD" sub="Step through each pathway. Colors show who acts; the firewall keeps the treating team's care separate from the recovery team's interests." src={['ls-cfr-482-45', 'ls-optn-dcd-2026', 'ls-gries-2013']}>
      <div className="space-y-4">
        <Segmented value={path} onChange={(v) => { setPath(v); setI(0); }} options={[{ v: 'dbd', l: 'Donation after brain death (DBD)' }, { v: 'dcd', l: 'Donation after circulatory death (DCD)' }]} />
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${W} 92`} className="h-auto w-full min-w-[320px]" role="img" aria-label={`${path.toUpperCase()} step ${k + 1} of ${steps.length}: ${s.label}`}>
            <line x1={gap / 2} y1={34} x2={W - gap / 2} y2={34} stroke="currentColor" opacity={0.25} strokeWidth={2} />
            <line x1={gap / 2} y1={34} x2={gap / 2 + k * gap} y2={34} stroke="currentColor" opacity={0.8} strokeWidth={3} style={{ transition: 'all .3s' }} />
            {steps.map((st, j) => (
              <g key={st.id} role="button" tabIndex={0} aria-label={`Step ${j + 1}: ${st.label}`} onClick={() => setI(j)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setI(j); } }} className="cursor-pointer">
                <circle cx={gap / 2 + j * gap} cy={34} r={j === k ? 13 : 10} fill={`hsl(${WHO[st.who].hue} 65% ${j <= k ? 48 : 75}%)`} stroke={j === k ? 'hsl(var(--foreground))' : 'none'} strokeWidth={2} style={{ transition: 'all .25s' }} />
                <text x={gap / 2 + j * gap} y={38} textAnchor="middle" fontSize={11} fontWeight={700} fill="white" pointerEvents="none">{j + 1}</text>
                <text x={gap / 2 + j * gap} y={66} textAnchor="middle" fontSize={8.5} fill="currentColor" opacity={j === k ? 1 : 0.6} pointerEvents="none">{WHO[st.who].l.split(' ')[0]}</text>
              </g>
            ))}
            {path === 'dcd' && (() => {
              const wi = DCD_STEPS.findIndex((x) => x.id === 'arrest');
              const xw = gap / 2 + wi * gap;
              return <text x={xw} y={10} textAnchor="middle" fontSize={8.5} fill="hsl(0 70% 45%)">≥ 5 min no-touch</text>;
            })()}
            <line x1={0} y1={84} x2={W} y2={84} stroke="hsl(0 70% 50%)" strokeDasharray="6 4" opacity={0.6} />
            <text x={W / 2} y={91} textAnchor="middle" fontSize={7.5} fill="hsl(0 70% 45%)">firewall: OPO and recovery staff never direct the patient's care or the death declaration</text>
          </svg>
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          {(Object.keys(WHO) as Who[]).map((w) => (
            <span key={w} className="flex items-center gap-1"><span className="h-3 w-3 rounded-full" style={{ background: `hsl(${WHO[w].hue} 65% 48%)` }} />{WHO[w].l}</span>
          ))}
        </div>
        <div className="rounded-xl border p-3 text-sm fade-in" key={`${path}-${k}`} aria-live="polite">
          <div className="font-semibold">{k + 1}. {s.label}</div>
          <p className="mt-1">{s.detail}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setI(Math.max(0, k - 1))} disabled={k === 0}>Back</Button>
          <Button onClick={() => setI(Math.min(steps.length - 1, k + 1))} disabled={k === steps.length - 1}>Next step</Button>
        </div>

        {path === 'dcd' && (
          <div className="rounded-xl border p-3">
            <Slider label="Minutes since circulatory arrest" value={wait} min={0} max={10} onChange={setWait} hint="Pulselessness, apnea and unresponsiveness confirmed by the treating clinician" />
            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
              <div className="h-full transition-all" style={{ width: `${(wait / 10) * 100}%`, background: wait >= 5 ? 'hsl(150 60% 42%)' : 'hsl(0 65% 50%)' }} />
            </div>
            <div className="mt-2">
              <Verdict tone={wait >= 5 ? 'ok' : 'stop'} title={wait >= 5 ? 'Death may be declared; recovery may begin' : `Hands off: ${5 - wait} more minute${5 - wait === 1 ? '' : 's'}`}>
                {wait >= 5 ? 'The declaring clinician confirms death; recovery staff enter only now.' : 'No recovery procedures during the no-touch period. The wait excludes autoresuscitation and protects the dead donor rule.'} <Cite ids={['ls-optn-dcd-2026', 'ls-gries-2013']} />
              </Verdict>
            </div>
          </div>
        )}

        <div className="rounded-xl border p-3">
          <div className="mb-2 text-sm font-medium">Firewall check: is this allowed?</div>
          <div className="grid gap-1.5">
            {FIREWALL.map((f, j) => (
              <button key={f.t} type="button" onClick={() => setFw(j)} aria-pressed={fw === j}
                className={cn('rounded-lg border px-2 py-1.5 text-left text-sm transition', fw === j ? (f.bad ? 'border-rose-500/60 bg-rose-500/10' : 'border-emerald-500/60 bg-emerald-500/10') : 'hover:bg-muted')}>
                {f.t}
                {fw === j && <span className="block text-xs font-medium">{f.bad ? 'Violation: keep recovery interests out of patient care, the death declaration and its timing.' : 'Allowed: decisions and declaration stay with the treating team and family.'}</span>}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">A registered donor's first-person authorization is legally binding in Revised UAGA states; the OPO, not the bedside team, makes the request. <Cite ids={['ls-ruaga-ma', 'ls-cfr-482-45']} /></p>
      </div>
    </Frame>
  );
}
