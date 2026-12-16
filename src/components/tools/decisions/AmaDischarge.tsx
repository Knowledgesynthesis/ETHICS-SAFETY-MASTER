import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { Frame, Stat } from '../Frame';
import { Verdict } from '@/components/ui/Controls';
import { Button } from '@/components/ui/Button';
import { Cite } from '@/components/ui/Cite';
import { cn } from '@/lib/utils';
import { Label } from './ui';

const HUE = 265;

interface Step { title: string; do: string; say: string; pitfall: string; choices: { text: string; good: boolean; fb: string }[] }
const STEPS: Step[] = [
  {
    title: 'Assess capacity for this decision', do: 'Check the four abilities, scaled to the risk of leaving. Look for intoxication, delirium, hypoxia, hypoglycemia.',
    say: '"Tell me what you understand about what could happen if you leave tonight."', pitfall: 'Assuming that wanting to leave proves incapacity, or that a calm manner proves capacity.',
    choices: [
      { text: 'He can explain the risk of a missed MI and why he wants to go; no confusion.', good: true, fb: 'He has capacity for this decision. Go on to explore his reasons.' },
      { text: 'He is slurring and cannot say what the troponin test is for.', good: false, fb: 'He may lack capacity right now. Do not discharge; treat the cause, keep him safe, and reassess.' },
    ],
  },
  {
    title: 'Ask why he wants to leave', do: 'Find the real reason: child care, a pet, work, cost, fear, withdrawal, a bad experience on the unit.',
    say: '"What would have to change for you to feel OK staying?"', pitfall: 'Skipping straight to the form.',
    choices: [
      { text: 'His dog is alone at home and he has no one to feed it.', good: true, fb: 'A solvable problem. Social work or a neighbor may fix it and keep him here.' },
      { text: 'He says only "I hate hospitals."', good: true, fb: 'Dig deeper: fear, past trauma or withdrawal may be underneath.' },
    ],
  },
  {
    title: 'Fix what you can', do: 'Treat pain or withdrawal, call social work, change a roommate, set a shorter plan, speed up a test.',
    say: '"If we get the second troponin in two hours, would you stay for that?"', pitfall: 'Treating the stay as all-or-nothing.',
    choices: [
      { text: 'Offer a shorter observation with a defined end point.', good: true, fb: 'A negotiated plan often beats an AMA discharge.' },
      { text: 'Tell him he must stay until the attending rounds tomorrow.', good: false, fb: 'Inflexible demands push patients out the door.' },
    ],
  },
  {
    title: 'Explain the risks in plain terms', do: 'Name the specific risks of leaving (missed MI, death), and what the remaining workup would add.',
    say: '"The test we still need could show a heart attack that we would treat tonight."', pitfall: 'Threats or exaggeration; that is coercion, not disclosure.',
    choices: [
      { text: 'Tell him his insurance will not pay if he leaves AMA.', good: false, fb: 'False. Schaefer (2012) found no payment refused because of AMA status among 526 AMA discharges, yet most residents believed it.' },
      { text: 'Describe the chance of a missed heart attack and what follow-up testing could catch it.', good: true, fb: 'Honest, specific risk disclosure is the core of informed refusal.' },
    ],
  },
  {
    title: 'Offer the best plan he will accept', do: 'Second-best care: prescriptions, outpatient stress test, return precautions, a follow-up visit.',
    say: '"Here is a prescription and an appointment for Thursday. Come back if the pain returns."', pitfall: 'Withholding prescriptions or follow-up to punish the choice.',
    choices: [
      { text: 'Give aspirin, nitroglycerin, a clinic slot and clear return precautions.', good: true, fb: 'Harm reduction respects his choice and keeps him safer.' },
      { text: 'Refuse prescriptions because he is leaving against advice.', good: false, fb: 'Leaving AMA does not end your duty to provide reasonable care he will accept.' },
    ],
  },
  {
    title: 'Document the discussion', do: 'Capacity findings, reasons, risks explained in his words, alternatives offered, plan, who was present.',
    say: '(Chart) "Patient able to explain risk of MI and death; prefers to leave to care for his dog..."', pitfall: 'Relying on a signed form alone.',
    choices: [
      { text: 'He refuses to sign the AMA form, so note that and document the conversation.', good: true, fb: 'The form is optional. The documented discussion is what matters ethically and legally.' },
      { text: 'He refuses to sign, so you cannot let him leave.', good: false, fb: 'A capable adult may leave without signing anything.' },
    ],
  },
  {
    title: 'Leave the door open', do: 'Make clear he is welcome back at any time, with no penalty.',
    say: '"If you change your mind tonight or this week, come straight back. We will see you."', pitfall: 'Ending on anger or blame.',
    choices: [
      { text: 'Tell him that he is welcome back at any time.', good: true, fb: 'A respectful exit raises the odds he returns if symptoms recur.' },
      { text: 'Tell him that if he leaves he should not expect to be readmitted.', good: false, fb: 'False and harmful; it discourages a return when he most needs it.' },
    ],
  },
];

const MYTHS = [
  { myth: 'Insurance will not pay if a patient leaves AMA.', fact: 'In 46,319 admissions, payment was refused for 4.1% of the 526 AMA discharges, all for administrative reasons and none because of AMA status. 68.6% of residents believed the myth.', src: 'dc-schaefer2012' },
  { myth: 'The patient must sign the AMA form before leaving.', fact: 'No. A capable adult may leave without signing. Document the discussion and the refusal to sign.', src: 'dc-alfandre2009' },
  { myth: 'Leaving AMA means the patient lacks capacity.', fact: 'Disagreeing with advice is not incapacity. Assess the four abilities for this decision.', src: 'dc-appelbaum2007' },
  { myth: 'AMA patients forfeit prescriptions and follow-up.', fact: 'Offer the best plan the patient will accept: prescriptions, follow-up and return precautions.', src: 'dc-alfandre2009' },
  { myth: 'An AMA discharge is low risk.', fact: 'Southern (2012): adjusted 30-day mortality OR 2.05 and readmission OR 1.84 versus routine discharge.', src: 'dc-southern2012' },
  { myth: 'You can hold a capable patient until the workup is done.', fact: 'Holding a capable adult against their will is battery or false imprisonment. Persuade, negotiate and document.', src: 'dc-schloendorff' },
];

export function AmaDischarge() {
  const [k, setK] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const s = STEPS[k];
  const pick = picks[k];
  const good = Object.entries(picks).filter(([i, c]) => STEPS[+i].choices[c].good).length;
  const flip = (i: number) => { const n = new Set(flipped); if (n.has(i)) n.delete(i); else n.add(i); setFlipped(n); };
  return (
    <Frame id="ama-discharge" title="Discharge against medical advice: step by step" sub="Walk Mr. Haruto Sato (58, chest pain, first troponin normal) through a safe AMA discharge, then bust the myths." src={['dc-alfandre2009', 'dc-schaefer2012', 'dc-southern2012']}>
      <ol className="flex gap-1" aria-label="Steps">
        {STEPS.map((st, i) => {
          const p = picks[i];
          const state = p === undefined ? 'todo' : st.choices[p].good ? 'good' : 'bad';
          return (
            <li key={st.title} className="min-w-0 flex-1">
              <button type="button" onClick={() => setK(i)} aria-current={i === k ? 'step' : undefined} aria-label={`Step ${i + 1}: ${st.title}`}
                className={cn('h-2 w-full rounded-full transition', i === k && 'ring-2 ring-offset-1 ring-offset-background', state === 'good' ? 'bg-emerald-500' : state === 'bad' ? 'bg-rose-500' : 'bg-muted')}
                style={i === k ? { ['--tw-ring-color' as string]: `hsl(${HUE} 70% 50%)` } : undefined} />
            </li>
          );
        })}
      </ol>
      <div className="mt-3 grid min-w-0 gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="min-w-0 rounded-xl border p-3" style={{ borderColor: `hsl(${HUE} 60% 50% / .4)` }}>
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: `hsl(${HUE} 60% 50%)` }}>{k + 1}</span>
            <h4 className="font-semibold">{s.title}</h4>
          </div>
          <p className="mt-2 text-sm">{s.do}</p>
          <p className="mt-1 text-sm italic text-muted-foreground">{s.say}</p>
          <p className="mt-1 text-xs"><b>Pitfall:</b> {s.pitfall}</p>
          <Label>What happens next?</Label>
          <div className="space-y-1.5">
            {s.choices.map((c, i) => (
              <button key={c.text} type="button" onClick={() => setPicks({ ...picks, [k]: i })} aria-pressed={pick === i}
                className={cn('w-full rounded-lg border p-2 text-left text-sm transition hover:bg-muted', pick === i && (c.good ? 'border-emerald-500 bg-emerald-500/10' : 'border-rose-500 bg-rose-500/10'))}>
                {c.text}
              </button>
            ))}
          </div>
          {pick !== undefined && (
            <div className="fade-in mt-2" aria-live="polite">
              <Verdict tone={s.choices[pick].good ? 'ok' : 'stop'} title={s.choices[pick].good ? 'Good move' : 'Rethink'}>{s.choices[pick].fb}</Verdict>
            </div>
          )}
          <div className="mt-3 flex justify-between">
            <Button variant="ghost" disabled={k === 0} onClick={() => setK(k - 1)}><ChevronLeft className="h-4 w-4" /> Back</Button>
            {k < STEPS.length - 1
              ? <Button onClick={() => setK(k + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
              : <Button variant="outline" onClick={() => { setK(0); setPicks({}); }}><RotateCcw className="h-4 w-4" /> Restart</Button>}
          </div>
        </div>
        <div className="min-w-0 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <Stat label="AMA share" value="1-2%" />
            <Stat label="30-day death OR" value="2.05" tone="hsl(350 70% 52%)" />
            <Stat label="Good moves" value={`${good}/${STEPS.length}`} />
          </div>
          <Label>Myth-buster: tap a card</Label>
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
            {MYTHS.map((m, i) => {
              const on = flipped.has(i);
              return (
                <button key={m.myth} type="button" onClick={() => flip(i)} aria-pressed={on}
                  className={cn('min-h-[5.5rem] rounded-xl border p-2 text-left text-xs transition sm:text-sm', on ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-rose-500/40 bg-rose-500/5 hover:shadow')}>
                  <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide">{on ? 'Fact' : 'Myth'}</span>
                  {on ? m.fact : m.myth}
                  {on && <Cite ids={[m.src]} className="mt-1" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Frame>
  );
}
