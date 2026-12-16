# Ethics & Safety Master

Medical ethics, health law and patient safety for students and clinicians. Each topic is built around engines you can move: a who-decides pathway, a capacity assessment with a sliding scale, a HIPAA disclosure engine, an EMTALA campus walker, a restraint-order clock, a brain death determination walker with a live apnea test graph, an IRB review router, a crisis triage simulator, a Swiss cheese hazard simulator, run and control charts, FMEA, I-PASS and disclosure builders. Every rule, deadline, count and study result links to the regulation, court opinion, AMA Code opinion, guideline or study it comes from.

Live: https://ethics-safety-master.vercel.app

## What is inside

| Pillar | Topics |
| --- | --- |
| Ethics and communication | Principles and reasoning, hard conversations (SPIKES, NURSE, shared decisions, interpreters), error disclosure (AMA 8.6, CANDOR) |
| Who decides | Informed consent and refusal, decision-making capacity, advance directives and surrogates, children and adolescents, end of life (POLST, double effect, MAID, brain death, donation) |
| Privacy and the law | Confidentiality and HIPAA, mandatory reporting and duty to protect, EMTALA, holds, restraints and malpractice |
| Profession, research, public health | Professionalism and boundaries, conflicts of interest and publication, research ethics (Common Rule, FDA, Helsinki 2024), public health and scarce resources |
| Patient safety and quality | Safety science and just culture, RCA2 and FMEA, quality improvement, medication safety, teams and handoffs, diagnostic safety |

Plus practice questions with explanations, branching cases, spaced-repetition flashcards, a frameworks sheet, and a sources page that lists every value not confirmed in full primary text.

## Develop

```bash
npm ci
npm run dev
npm run check   # content integrity: every source cited, every tool placed, self-tests of the decision logic
npm run build   # type-checks, runs the check, then builds
```

Stack: Vite, React 18, TypeScript, Tailwind, zustand (progress saved in the browser), react-router, vite-plugin-pwa (works offline after the first visit). Deployed on Vercel from `main`.

## Content layout

- `src/content/domains/*.ts`: sources, topics, questions, flashcards and cases per domain
- `src/components/tools/`: interactive engines, keyed by id
- `src/lib/clinical/`: the decision logic behind the engines, each file with self-tests run by `npm run check`
