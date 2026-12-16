import { useMemo, useState } from 'react';
import { Frame, Stat } from '@/components/tools/Frame';
import { Segmented, Slider, Toggle, Verdict, type Tone } from '@/components/ui/Controls';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import {
  SERVICES, svc, teenNextStep, emancipationCheck, refusalPath, ASSENT_STAGES, assentStage,
  type ServiceKey, type EmancipationInput, type RefusalInput, type RefusalKind, type EmancipationStatus,
} from '@/lib/clinical/lifespan';
import { Presets, Tick, Varies } from './ui';

/* ───────────────────────── 1. Minor consent map ───────────────────────── */

const OVERLAY_INFO = {
  titlex: { label: 'Title X', text: 'Title X family planning projects must serve adolescents confidentially: they may not require parental consent or notify parents (42 CFR 59.10(b)), while encouraging family involvement.', src: 'ls-title-x' },
  hipaa: { label: 'HIPAA', text: 'When a minor lawfully consents alone, the minor controls the records, and state law decides whether a parent may see them (45 CFR 164.502(g)(3)). Where state law is silent, the clinician uses professional judgment.', src: 'ls-hipaa-pr' },
  part2: { label: '42 CFR Part 2', text: 'Federally assisted substance use programs: where state law lets a minor get treatment alone, only the minor can authorize disclosure, including to parents (42 CFR 2.14(a)).', src: 'ls-part2-minors' },
} as const;

const CONSENT_PRESETS: { label: string; v: { k: ServiceKey; age: number; selfHarmRisk: boolean; abuse: boolean; titleXClinic: boolean } }[] = [
  { label: '15-year-old asks for pills at a Title X clinic', v: { k: 'contra', age: 15, selfHarmRisk: false, abuse: false, titleXClinic: true } },
  { label: '16-year-old with urethral discharge', v: { k: 'sti', age: 16, selfHarmRisk: false, abuse: false, titleXClinic: false } },
  { label: '17-year-old wants alcohol treatment', v: { k: 'sud', age: 17, selfHarmRisk: false, abuse: false, titleXClinic: false } },
  { label: '13-year-old with depression and a plan', v: { k: 'mh', age: 13, selfHarmRisk: true, abuse: false, titleXClinic: false } },
  { label: '14-year-old, pregnant by an adult', v: { k: 'prenatal', age: 14, selfHarmRisk: false, abuse: true, titleXClinic: false } },
];

export function MinorConsentMap() {
  const [k, setK] = useState<ServiceKey>('contra');
  const [age, setAge] = useState(15);
  const [selfHarmRisk, setRisk] = useState(false);
  const [abuse, setAbuse] = useState(false);
  const [titleXClinic, setTx] = useState(true);
  const [active, setActive] = useState<string>(CONSENT_PRESETS[0].label);
  const s = svc(k);
  const cells = useMemo(() => s.bands.flatMap((b, bi) => Array.from({ length: b.n }, () => bi)), [s]);
  const next = teenNextStep(k, { age, selfHarmRisk, abuse, titleXClinic });
  const tone: Tone = next.tone;

  return (
    <Frame id="minor-consent-map" title="Minor consent by service" sub="What a teen can consent to alone depends on the service and the state. Each square is one of 51 jurisdictions (50 states + DC), grouped by rule." src={['ls-gutt-contra-2026', 'ls-gutt-sti-2026', 'ls-kerwin-2015']}>
      <div className="space-y-4">
        <Presets
          items={CONSENT_PRESETS}
          active={active}
          onPick={(v) => {
            setK(v.k); setAge(v.age); setRisk(v.selfHarmRisk); setAbuse(v.abuse); setTx(v.titleXClinic);
            setActive(CONSENT_PRESETS.find((p) => p.v === v)?.label ?? '');
          }}
        />
        <Segmented label="Service" value={k} onChange={(v) => { setK(v); setActive(''); }} options={SERVICES.map((x) => ({ v: x.key, l: x.label.split(' (')[0] }))} />

        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{s.asOf}</span><Varies />
            </div>
            <svg viewBox="0 0 340 66" className="h-auto w-full" role="img" aria-label={`${s.label}: ${s.bands.map((b) => `${b.n} ${b.label}`).join('; ')}`}>
              {cells.map((bi, i) => {
                const col = i % 17;
                const row = Math.floor(i / 17);
                return (
                  <rect key={`${k}-${i}`} x={col * 20 + 1} y={row * 22 + 1} width={18} height={20} rx={3} fill={`hsl(${s.bands[bi].hue} 65% 50%)`} className="fade-in">
                    <title>{s.bands[bi].label}</title>
                  </rect>
                );
              })}
            </svg>
            <ul className="mt-2 space-y-1 text-sm">
              {s.bands.map((b) => (
                <li key={b.label} className="flex items-start gap-2">
                  <span className="mt-1 h-3 w-3 shrink-0 rounded-sm" style={{ background: `hsl(${b.hue} 65% 50%)` }} aria-hidden />
                  <span className="min-w-0"><b className="tabular-nums">{b.n}</b> {b.label}{b.note && <span className="text-xs text-muted-foreground"> ({b.note})</span>}</span>
                </li>
              ))}
            </ul>
            {s.named && <p className="mt-2 text-xs text-muted-foreground">{s.named} <Cite ids={s.src} /></p>}
          </div>

          <div className="min-w-0 space-y-2">
            <div className="text-sm font-medium">Federal rules layered on top</div>
            {(['titlex', 'hipaa', 'part2'] as const).map((o) => {
              const on = s.overlays.includes(o);
              const info = OVERLAY_INFO[o];
              return (
                <div key={o} className={cn('rounded-xl border p-2 text-sm transition', on ? 'border-primary/60 bg-primary/5' : 'opacity-50')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{info.label}</span>
                    <span className="text-[11px] text-muted-foreground">{on ? 'applies to this service' : 'not the main rule here'}</span>
                  </div>
                  <p className="mt-0.5 text-xs">{info.text} <Cite ids={[info.src]} /></p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border p-3">
          <div className="mb-2 text-sm font-medium">Your patient: best next step</div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Slider label="Age" value={age} min={12} max={17} unit=" y" onChange={(v) => { setAge(v); setActive(''); }} />
            <div className="space-y-1.5">
              <Toggle label="Risk of serious self-harm" on={selfHarmRisk} onChange={(v) => { setRisk(v); setActive(''); }} />
              <Toggle label="Signs of abuse or exploitation" on={abuse} onChange={(v) => { setAbuse(v); setActive(''); }} />
              {k === 'contra' && <Toggle label="Seen at a Title X clinic" on={titleXClinic} onChange={(v) => { setTx(v); setActive(''); }} />}
            </div>
          </div>
          <div className="mt-3">
            <Verdict tone={tone === 'ok' ? 'ok' : tone} title={next.step}>{next.why}</Verdict>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────────────────── 2. Emancipation check ───────────────────────── */

const EMANC_FACTS: { key: keyof EmancipationInput; label: string; hint: string }[] = [
  { key: 'courtOrder', label: 'Court decree of emancipation', hint: 'Granted on petition under state law' },
  { key: 'married', label: 'Married', hint: 'Some states now bar marriage under 18' },
  { key: 'military', label: 'On active military duty', hint: '' },
  { key: 'independent', label: 'Lives apart and supports self financially', hint: 'Recognized in some states; proof varies' },
  { key: 'parent', label: 'Is a parent', hint: '' },
  { key: 'pregnant', label: 'Is pregnant', hint: '' },
];
const EMANC_LEVELS: { s: EmancipationStatus; label: string; hue: number }[] = [
  { s: 'parent', label: 'Parent permits', hue: 0 },
  { s: 'limited', label: 'Service-specific', hue: 35 },
  { s: 'likely', label: 'Depends on state', hue: 60 },
  { s: 'emancipated', label: 'Emancipated', hue: 150 },
];
const NONE: EmancipationInput = { married: false, military: false, courtOrder: false, independent: false, parent: false, pregnant: false };
const EMANC_PRESETS = [
  { label: '16-year-old mother, baby with fever', v: { ...NONE, parent: true } },
  { label: '17-year-old Marine recruit on duty', v: { ...NONE, military: true } },
  { label: '16-year-old living alone, working full time', v: { ...NONE, independent: true } },
  { label: '15-year-old, pregnant, needs an appendectomy', v: { ...NONE, pregnant: true } },
  { label: '17-year-old with a court decree', v: { ...NONE, courtOrder: true } },
];

export function EmancipationCheck() {
  const [x, setX] = useState<EmancipationInput>(EMANC_PRESETS[0].v);
  const r = emancipationCheck(x);
  const idx = EMANC_LEVELS.findIndex((l) => l.s === r.status);
  const tone: Tone = r.status === 'emancipated' ? 'ok' : r.status === 'parent' ? 'stop' : 'warn';
  return (
    <Frame id="emancipation-check" title="Is this minor emancipated?" sub="Emancipation is a legal status set by state law. Being a parent or pregnant grants consent for specific care, not general emancipation." src={['ls-emancipation-wex', 'ls-gutt-parents', 'ls-gutt-prenatal']}>
      <div className="space-y-4">
        <Presets items={EMANC_PRESETS} onPick={setX} />
        <div className="grid gap-1.5 sm:grid-cols-2">
          {EMANC_FACTS.map((f) => (
            <Tick key={f.key} on={x[f.key]} onClick={() => setX({ ...x, [f.key]: !x[f.key] })} label={f.label} hint={f.hint || undefined} />
          ))}
        </div>
        <div>
          <svg viewBox="0 0 400 46" className="h-auto w-full" role="img" aria-label={`Status: ${EMANC_LEVELS[idx].label}`}>
            {EMANC_LEVELS.map((l, i) => (
              <g key={l.s}>
                <rect x={i * 100 + 2} y={4} width={96} height={18} rx={4} fill={`hsl(${l.hue} 65% 50%)`} opacity={i === idx ? 1 : 0.25} style={{ transition: 'opacity .3s' }} />
                <text x={i * 100 + 50} y={38} textAnchor="middle" fontSize={11} fill="currentColor" fontWeight={i === idx ? 700 : 400}>{l.label}</text>
              </g>
            ))}
            <path d={`M${idx * 100 + 44} 0 L${idx * 100 + 56} 0 L${idx * 100 + 50} 7 Z`} fill="currentColor" style={{ transition: 'all .3s' }} />
          </svg>
        </div>
        <Verdict tone={tone} title={r.title}>
          <ul className="list-disc space-y-0.5 pl-4">{r.reasons.map((t) => <li key={t}>{t}</li>)}</ul>
          {r.scope.length > 0 && (
            <>
              <div className="mt-2 font-medium">Service-specific consent</div>
              <ul className="list-disc space-y-0.5 pl-4">{r.scope.map((t) => <li key={t}>{t}</li>)}</ul>
            </>
          )}
        </Verdict>
        <p className="text-xs text-muted-foreground">
          Emergency exception: when delay would risk death or serious harm, treat any minor without waiting for a parent. <Varies>Grounds vary by state</Varies>
        </p>
      </div>
    </Frame>
  );
}

/* ───────────────────────── 3. Parental refusal pathway ───────────────────────── */

const REFUSAL_PRESETS: { label: string; v: RefusalInput }[] = [
  { label: 'JW parents refuse blood for a bleeding 6-year-old', v: { lifeThreatening: true, imminent: true, effective: true, lowBurden: true, vaccine: false } },
  { label: 'Parents refuse chemo for curable leukemia', v: { lifeThreatening: true, imminent: false, effective: true, lowBurden: false, vaccine: false } },
  { label: 'Parents decline a third-line regimen with 10% response', v: { lifeThreatening: true, imminent: false, effective: false, lowBurden: false, vaccine: false } },
  { label: 'Parents decline tympanostomy tubes', v: { lifeThreatening: false, imminent: false, effective: true, lowBurden: false, vaccine: false } },
  { label: 'Parents refuse MMR', v: { lifeThreatening: false, imminent: false, effective: true, lowBurden: true, vaccine: true } },
];

const REFUSAL_OUT: Record<RefusalKind, { tone: Tone; title: string; body: string; src: string[] }> = {
  emergency: { tone: 'stop', title: 'Treat now; do not wait for a court', body: 'Give the lifesaving treatment (for example, blood) under the emergency exception, document, and notify hospital counsel. Parents may not make martyrs of their children (Prince v. Massachusetts). Use blood-sparing strategies when they do not add risk.', src: ['ls-prince-1944', 'ls-jw-king-1968', 'ls-aap-religion-2013'] },
  serious: { tone: 'warn', title: 'Seek an ethics consult, then a court order or CPS', body: 'The refusal puts the child at significant risk of serious harm from an effective treatment (the harm principle). Keep talking with the family, involve ethics and counsel, and seek state intervention if they still refuse.', src: ['ls-diekema-2004', 'ls-aap-religion-2013'] },
  preference: { tone: 'ok', title: 'Respect parental discretion', body: 'When the treatment is unproven, very burdensome, or the harm of declining is not serious, parents decide. Keep the relationship, revisit, and document the discussion.', src: ['ls-aap-consent-2016-tr', 'ls-diekema-2004'] },
  vaccine: { tone: 'info', title: 'Educate, document, and keep caring for the child', body: 'Address concerns over repeated visits and document refusal. The AAP calls dismissal an acceptable option only after repeated attempts fail, with notice and about 30 days of continued emergency care.', src: ['ls-aap-vaccine-2024'] },
};

const NODES = [
  { id: 'start', x: 160, y: 18, t: 'Parents refuse' },
  { id: 'q1', x: 160, y: 72, t: 'Vaccine?' },
  { id: 'q2', x: 160, y: 126, t: 'Imminent threat to life?' },
  { id: 'q3', x: 160, y: 180, t: 'Serious harm, effective tx?' },
] as const;
const ENDS: Record<RefusalKind, { x: number; y: number; t: string; hue: number }> = {
  vaccine: { x: 280, y: 72, t: 'Educate, document', hue: 200 },
  emergency: { x: 280, y: 126, t: 'Treat now', hue: 0 },
  serious: { x: 280, y: 180, t: 'Ethics, court, CPS', hue: 35 },
  preference: { x: 160, y: 232, t: 'Parents decide', hue: 150 },
};

const ACTIVE_PATH: Record<RefusalKind, string> = {
  vaccine: 'M160 30 V72 H234',
  emergency: 'M160 30 V126 H234',
  serious: 'M160 30 V180 H234',
  preference: 'M160 30 V220',
};

export function ParentalRefusal() {
  const [x, setX] = useState<RefusalInput>(REFUSAL_PRESETS[0].v);
  const kind = refusalPath(x);
  const out = REFUSAL_OUT[kind];
  const reached = kind === 'vaccine' ? 1 : kind === 'emergency' ? 2 : 3;
  const set = (k: keyof RefusalInput) => (v: boolean) => setX({ ...x, [k]: v });
  return (
    <Frame id="parental-refusal" title="When parents refuse treatment" sub="Follow the path: how imminent and serious the harm is, and how effective the treatment is, decide who has the final word." src={['ls-prince-1944', 'ls-diekema-2004', 'ls-aap-religion-2013']}>
      <div className="space-y-4">
        <Presets items={REFUSAL_PRESETS} onPick={setX} />
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="space-y-1.5">
            <Toggle label="Refusal is of a vaccine" on={x.vaccine} onChange={set('vaccine')} />
            <Toggle label="Condition threatens life or serious harm" on={x.lifeThreatening} onChange={set('lifeThreatening')} />
            <Toggle label="Harm is imminent (minutes to hours)" on={x.imminent} onChange={set('imminent')} />
            <Toggle label="Treatment is proven and likely to work" on={x.effective} onChange={set('effective')} />
            <Toggle label="Burden of treatment is modest" on={x.lowBurden} onChange={set('lowBurden')} hint="Counts when harm is not life-threatening" />
          </div>
          <svg viewBox="0 0 360 250" className="h-auto w-full" role="img" aria-label={`Pathway ends at: ${ENDS[kind].t}`}>
            {NODES.slice(0, -1).map((n, i) => {
              const m = NODES[i + 1];
              const on = i < reached;
              return <line key={n.id} x1={n.x} y1={n.y + 12} x2={m.x} y2={m.y - 12} stroke="currentColor" strokeWidth={on ? 3 : 1.5} opacity={on ? 0.9 : 0.25} />;
            })}
            <line x1={160} y1={192} x2={160} y2={220} stroke="currentColor" strokeWidth={kind === 'preference' ? 3 : 1.5} opacity={kind === 'preference' ? 0.9 : 0.25} />
            {(['vaccine', 'emergency', 'serious'] as const).map((k2) => {
              const e = ENDS[k2];
              const on = k2 === kind;
              return (
                <line key={k2} x1={232} y1={e.y} x2={e.x - 46} y2={e.y} stroke="currentColor" strokeWidth={on ? 3 : 1.5} opacity={on ? 0.9 : 0.25} />
              );
            })}
            <style>{'@keyframes lsdraw{to{stroke-dashoffset:0}}'}</style>
            <path key={kind} d={ACTIVE_PATH[kind]} fill="none" stroke={`hsl(${ENDS[kind].hue} 70% 48%)`} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" opacity={0.85}
              style={{ strokeDasharray: 320, strokeDashoffset: 320, animation: 'lsdraw .9s ease-out forwards' }} />
            {NODES.map((n, i) => (
              <g key={n.id}>
                <rect x={n.x - 72} y={n.y - 12} width={144} height={24} rx={6} className={i <= reached ? 'fill-muted' : 'fill-muted/40'} stroke="currentColor" strokeOpacity={i <= reached ? 0.6 : 0.15} />
                <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize={11} fill="currentColor" opacity={i <= reached ? 1 : 0.4}>{n.t}</text>
              </g>
            ))}
            {(Object.keys(ENDS) as RefusalKind[]).map((k2) => {
              const e = ENDS[k2];
              const on = k2 === kind;
              return (
                <g key={k2} style={{ transition: 'opacity .3s' }} opacity={on ? 1 : 0.35}>
                  <rect x={e.x - 46} y={e.y - 12} width={92} height={24} rx={12} fill={`hsl(${e.hue} 70% 50% / ${on ? 0.9 : 0.25})`} />
                  <text x={e.x} y={e.y + 4} textAnchor="middle" fontSize={10.5} fontWeight={on ? 700 : 400} fill={on ? 'white' : 'currentColor'}>{e.t}</text>
                </g>
              );
            })}
            <text x={240} y={66} fontSize={9} fill="currentColor" opacity={0.6}>yes</text>
            <text x={240} y={120} fontSize={9} fill="currentColor" opacity={0.6}>yes</text>
            <text x={240} y={174} fontSize={9} fill="currentColor" opacity={0.6}>yes</text>
            <text x={166} y={212} fontSize={9} fill="currentColor" opacity={0.6}>no</text>
          </svg>
        </div>
        <Verdict tone={out.tone} title={out.title}>{out.body} <Cite ids={out.src} /></Verdict>
        <p className="text-xs text-muted-foreground">Adolescents: the AAP notes that adolescents generally may not refuse lifesaving treatment their parents and clinicians support; courts weigh maturity case by case (In re E.G., Illinois). <Cite ids={['ls-aap-consent-2016-tr', 'ls-in-re-eg-1989']} /></p>
      </div>
    </Frame>
  );
}

/* ───────────────────────── 4. Assent slider ───────────────────────── */

const ALONE_TIME = [
  'Explain confidentiality and its limits to teen and parent together',
  'Ask the parent to step out for part of the visit',
  'Screen home, school, activities, drugs, sex, mood and safety',
  'Ask how to reach the teen privately (phone, portal)',
  'Explain what parents may see in the portal and on insurance statements',
  'Agree on what will be shared with the parent, and how',
];

export function AssentSlider() {
  const [age, setAge] = useState(10);
  const [done, setDone] = useState<boolean[]>(ALONE_TIME.map(() => false));
  const st = assentStage(age);
  const count = done.filter(Boolean).length;
  return (
    <Frame id="assent-slider" title="Permission, assent, consent by age" sub="Drag the age. The AAP sets no age cutoffs for clinical assent; it ties the child's role to developing capacity. The bands below are teaching anchors." src={['ls-aap-consent-2016-ps', 'ls-aap-consent-2016-tr']}>
      <div className="space-y-4">
        <Presets items={[{ label: '4 y', v: 4 }, { label: '8 y', v: 8 }, { label: '12 y', v: 12 }, { label: '16 y', v: 16 }, { label: '18 y', v: 18 }]} onPick={setAge} />
        <Slider label="Age" value={age} min={0} max={18} unit=" y" onChange={setAge} />
        <svg viewBox="0 0 380 40" className="h-auto w-full" role="img" aria-label={`Stage: ${st.label}`}>
          {ASSENT_STAGES.map((s, i) => {
            const x0 = (s.from / 19) * 380;
            const w = ((s.to - s.from + 1) / 19) * 380;
            const hue = [210, 260, 300, 150][i];
            return (
              <g key={s.id}>
                <rect x={x0 + 1} y={6} width={w - 2} height={16} rx={4} fill={`hsl(${hue} 65% 50%)`} opacity={s.id === st.id ? 1 : 0.25} style={{ transition: 'opacity .3s' }} />
                <text x={x0 + w / 2} y={35} textAnchor="middle" fontSize={9.5} fill="currentColor" opacity={s.id === st.id ? 1 : 0.6}>{s.from === s.to ? `${s.from}+` : `${s.from}-${s.to}`}</text>
              </g>
            );
          })}
          <circle cx={((age + 0.5) / 19) * 380} cy={14} r={6} fill="hsl(var(--background))" stroke="currentColor" strokeWidth={2} style={{ transition: 'cx .2s' }} />
        </svg>
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat label="Stage" value={<span className="text-base">{st.label}</span>} />
          <Stat label="Who decides" value={<span className="text-sm font-medium">{st.who}</span>} />
        </div>
        <div className="rounded-xl border p-3 text-sm" aria-live="polite">
          <div className="font-medium">Do this</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">{st.doThis.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="mt-2 text-xs text-muted-foreground">Example: {st.example}</p>
        </div>
        {age >= 11 && age <= 17 && (
          <div className="rounded-xl border p-3">
            <div className="mb-2 flex items-center justify-between gap-2 text-sm">
              <span className="font-medium">Teen alone-time checklist</span>
              <span className="tabular-nums text-muted-foreground" aria-live="polite">{count}/{ALONE_TIME.length}</span>
            </div>
            <div className="grid gap-1.5">
              {ALONE_TIME.map((t, i) => (
                <Tick key={t} on={done[i]} onClick={() => setDone(done.map((d, j) => (j === i ? !d : d)))} label={t} />
              ))}
            </div>
            {count === ALONE_TIME.length && <div className="mt-2"><Verdict tone="ok" title="Confidential visit set up">Limits stated up front: risk of serious harm to self or others and suspected abuse. <Cite ids={['ls-aap-confid-2024', 'ls-aap-hit-2026']} /></Verdict></div>}
          </div>
        )}
      </div>
    </Frame>
  );
}
