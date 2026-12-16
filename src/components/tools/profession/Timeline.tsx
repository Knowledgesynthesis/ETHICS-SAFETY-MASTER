import { useState } from 'react';
import { Segmented } from '@/components/ui/Controls';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { Frame } from '../Frame';

type Kind = 'harm' | 'rule';
interface Ev { y: number; title: string; kind: Kind; what: string; rule: string; src: string[] }
const EVENTS: Ev[] = [
  { y: 1932, title: 'Tuskegee study begins', kind: 'harm', what: 'The US Public Health Service starts following 600 Black men in Macon County, Alabama (399 with syphilis, 201 without), telling them they are treated for "bad blood." No informed consent.', rule: 'Its 1972 exposure led to the National Research Act (1974), the National Commission and the Belmont Report.', src: ['pr-tuskegee'] },
  { y: 1943, title: 'Penicillin becomes standard', kind: 'harm', what: 'By 1943 penicillin was the treatment of choice for syphilis, yet it was withheld from the Tuskegee men for decades.', rule: 'Shows why ongoing review matters: a study ethical at its start can become unethical when standard care changes.', src: ['pr-tuskegee'] },
  { y: 1947, title: 'Nuremberg Code', kind: 'rule', what: 'The Doctors\' Trial judges Nazi physicians for experiments on prisoners.', rule: '"The voluntary consent of the human subject is absolutely essential"; subjects may stop; the scientist must be ready to end the experiment.', src: ['pr-nuremberg'] },
  { y: 1951, title: 'HeLa cells taken', kind: 'harm', what: 'Cervical cancer cells from Henrietta Lacks, a Black woman treated at Johns Hopkins, are grown and shared worldwide without her knowledge or consent.', rule: 'The 2013 NIH-Lacks Family Agreement put HeLa genome data under controlled access; the 2018 Common Rule added broad consent for stored specimens.', src: ['pr-nih-hela', 'pr-ecfr-46'] },
  { y: 1956, title: 'Willowbrook hepatitis studies', kind: 'harm', what: 'Children with intellectual disability at a New York state school are deliberately infected with hepatitis; parents consent under admission pressure.', rule: 'Fed the 1983 Subpart D protections for children: risk categories, parental permission and child assent.', src: ['pr-krugman', 'pr-ecfr-46d'] },
  { y: 1964, title: 'Declaration of Helsinki', kind: 'rule', what: 'The World Medical Association adopts ethical principles for medical research by physicians.', rule: 'Independent ethics committee review, consent, and (later) limits on placebo and trial registration. Latest revision: October 2024.', src: ['pr-helsinki'] },
  { y: 1966, title: 'Beecher\'s NEJM exposé', kind: 'harm', what: 'Henry Beecher describes 22 published studies that put subjects at risk without consent, in mainstream journals.', rule: 'Pushed institutions toward independent prior review of research by committees, the forerunners of IRBs.', src: ['pr-beecher'] },
  { y: 1972, title: 'Tuskegee exposed and ended', kind: 'harm', what: 'An Associated Press story makes the study public; an advisory panel ends it. A $10 million settlement follows in 1974; a presidential apology in 1997.', rule: 'National Research Act (1974): IRB requirements and the National Commission.', src: ['pr-tuskegee'] },
  { y: 1979, title: 'Belmont Report', kind: 'rule', what: 'The National Commission publishes its principles.', rule: 'Respect for persons → informed consent; beneficence → risk/benefit assessment; justice → fair selection of subjects.', src: ['pr-belmont'] },
  { y: 1983, title: 'Subpart D: children', kind: 'rule', what: 'HHS adds protections for children in research.', rule: '46.404-46.407 risk categories; one or both parents; assent as affirmative agreement.', src: ['pr-ecfr-46d'] },
  { y: 1996, title: 'FDA emergency research exception', kind: 'rule', what: 'FDA creates a narrow path for trials in emergencies where consent is impossible.', rule: '21 CFR 50.24: community consultation, public disclosure, independent DMC, separate IND.', src: ['pr-ecfr-5024'] },
  { y: 1999, title: 'Jesse Gelsinger dies', kind: 'harm', what: 'An 18-year-old with OTC deficiency dies in a gene-therapy trial; investigator financial conflicts and unreported adverse events come to light.', rule: 'Tighter oversight of gene-therapy trials, adverse-event reporting and investigator conflict-of-interest management.', src: ['pr-gelsinger'] },
  { y: 2013, title: 'NIH-Lacks Family Agreement', kind: 'rule', what: 'NIH and the Lacks family agree on access to HeLa genome data.', rule: 'Controlled access through dbGaP with a working group, including family members, reviewing requests.', src: ['pr-nih-hela'] },
  { y: 2016, title: 'Trial registration rule', kind: 'rule', what: 'HHS finalizes 42 CFR Part 11 under FDAAA 801.', rule: 'Register within 21 days of first enrollment; report results within 1 year of primary completion.', src: ['pr-ecfr-11'] },
  { y: 2019, title: 'Revised Common Rule in force', kind: 'rule', what: 'The 2018 Requirements take effect (compliance January 21, 2019).', rule: 'Key-information consent, broad consent, new exemptions with limited IRB review, no continuing review for expedited studies, single IRB from 2020.', src: ['pr-ohrp-rule', 'pr-ecfr-46'] },
  { y: 2023, title: 'FDA minimal-risk consent waiver', kind: 'rule', what: 'FDA final rule of December 21, 2023.', rule: '21 CFR 50.22 lets IRBs waive or alter consent for minimal-risk clinical investigations.', src: ['pr-ecfr-5022'] },
  { y: 2024, title: 'Helsinki revised; misconduct rule', kind: 'rule', what: 'WMA revises the Declaration (October); HHS revises 42 CFR Part 93 (September).', rule: 'Helsinki: "participants," electronic consent, post-trial provisions. Part 93: self-plagiarism and authorship disputes excluded from federal misconduct.', src: ['pr-helsinki', 'pr-fr-93'] },
  { y: 2025, title: 'ICH E6(R3) and CONSORT 2025', kind: 'rule', what: 'Updated good clinical practice (EU effective July 23, 2025; FDA guidance September 2025) and an updated trial reporting checklist.', rule: 'Risk-proportionate, quality-by-design trial conduct; CONSORT 30 items with open-science items.', src: ['pr-ich-e6', 'pr-consort'] },
  { y: 2026, title: 'Part 93 applies; E6 Annex 2', kind: 'rule', what: 'Institutions must follow the revised misconduct procedures from January 1, 2026; ICH E6(R3) Annex 2 reaches Step 4 in June.', rule: 'New misconduct procedures in force; GCP guidance for decentralized and pragmatic trial elements.', src: ['pr-fr-93', 'pr-ich-e6'] },
];

const X0 = 1928; const X1 = 2030; const W = 760;
const xOf = (y: number) => 20 + ((y - X0) / (X1 - X0)) * (W - 40);

export function ResearchTimeline() {
  const [f, setF] = useState<'all' | Kind>('all');
  const [sel, setSel] = useState(2);
  const ev = EVENTS[sel];
  const shown = EVENTS.map((e, i) => ({ e, i })).filter(({ e }) => f === 'all' || e.kind === f);
  return (
    <Frame id="research-timeline" title="Research ethics timeline, 1932-2026" sub="Tap an event to see what happened and the rule it produced." src={['pr-tuskegee', 'pr-nuremberg', 'pr-belmont', 'pr-helsinki', 'pr-ohrp-rule']}>
      <Segmented label="Show" value={f} onChange={setF} options={[{ v: 'all', l: 'All' }, { v: 'harm', l: 'Harms and scandals' }, { v: 'rule', l: 'Rules produced' }]} />
      <div className="mt-3 overflow-x-auto">
        <svg viewBox={`0 0 ${W} 150`} className="h-auto w-full min-w-[640px]" role="group" aria-label="Timeline of research ethics events">
          <line x1={20} x2={W - 20} y1={75} y2={75} stroke="hsl(var(--foreground) / 0.4)" />
          {[1930, 1950, 1970, 1990, 2010, 2030].map((y) => (
            <g key={y}><line x1={xOf(y)} x2={xOf(y)} y1={70} y2={80} stroke="hsl(var(--foreground) / 0.4)" /><text x={xOf(y)} y={95} fontSize={10} textAnchor="middle" fill="currentColor">{y}</text></g>
          ))}
          {shown.map(({ e, i }, k) => {
            const up = e.kind === 'harm';
            const lane = k % 2;
            const ly = up ? 52 - lane * 22 : 110 + lane * 22;
            const on = i === sel;
            const color = up ? 'hsl(350 70% 52%)' : 'hsl(20 80% 48%)';
            return (
              <g key={e.title} role="button" tabIndex={0} aria-pressed={on} aria-label={`${e.y}: ${e.title}`} className="cursor-pointer outline-none" onClick={() => setSel(i)} onKeyDown={(ev2) => { if (ev2.key === 'Enter' || ev2.key === ' ') { ev2.preventDefault(); setSel(i); } }}>
                <line x1={xOf(e.y)} x2={xOf(e.y)} y1={75} y2={ly + (up ? 4 : -10)} stroke={color} strokeOpacity={0.5} />
                <circle cx={xOf(e.y)} cy={75} r={on ? 7 : 5} fill={color} stroke={on ? 'hsl(var(--foreground))' : 'none'} strokeWidth={2} />
                <text x={xOf(e.y)} y={ly} fontSize={10} textAnchor="middle" fill="currentColor" fontWeight={on ? 700 : 400}>{e.y}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Events">
        {shown.map(({ e, i }) => (
          <button key={e.title} type="button" aria-pressed={i === sel} onClick={() => setSel(i)} className={cn('rounded-full border px-2.5 py-0.5 text-xs transition', i === sel ? 'border-primary bg-primary/10 font-semibold' : 'hover:bg-muted')}>{e.y} {e.title}</button>
        ))}
      </div>
      <div className="fade-in mt-3 grid gap-2 sm:grid-cols-2" aria-live="polite" key={sel}>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 text-sm"><div className="font-semibold">{ev.y}: {ev.title}</div><p className="mt-1">{ev.what}</p></div>
        <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3 text-sm"><div className="font-semibold">Rule it produced or reflects</div><p className="mt-1">{ev.rule}</p><Cite ids={ev.src} className="mt-1" /></div>
      </div>
    </Frame>
  );
}
