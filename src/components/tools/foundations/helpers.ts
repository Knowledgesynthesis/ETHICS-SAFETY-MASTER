export const toneColor = (q: number) => (q >= 2 ? 'hsl(150 60% 40%)' : q === 1 ? 'hsl(38 90% 48%)' : 'hsl(350 70% 50%)');
export const qMark = (q: number) => (q >= 2 ? '✓' : q === 1 ? '~' : '✗');
export const qWord = (q: number) => (q >= 2 ? 'Strong' : q === 1 ? 'Partial' : 'Weak');
