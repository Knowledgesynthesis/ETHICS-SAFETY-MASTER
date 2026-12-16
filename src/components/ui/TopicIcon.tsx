import type { CSSProperties } from 'react';
import {
  AlarmClock, Baby, BookHeart, BookOpenCheck, Brain, ClipboardCheck, EyeOff, FileLock, FileWarning, Flag, Gavel, HandHeart, Handshake,
  HeartHandshake, KeyRound, Landmark, LineChart, Lock, Megaphone, MessageCircle, Microscope, Pill, Repeat, Route, Scale, ScrollText,
  SearchCheck, Shield, ShieldAlert, Siren, Split, Stethoscope, Users, type LucideIcon,
} from 'lucide-react';

/** Icon names topics may use. */
const ICONS: Record<string, LucideIcon> = {
  AlarmClock, Baby, BookHeart, BookOpenCheck, Brain, ClipboardCheck, EyeOff, FileLock, FileWarning, Flag, Gavel, HandHeart, Handshake,
  HeartHandshake, KeyRound, Landmark, LineChart, Lock, Megaphone, MessageCircle, Microscope, Pill, Repeat, Route, Scale, ScrollText,
  SearchCheck, Shield, ShieldAlert, Siren, Split, Stethoscope, Users,
};

export function TopicIcon({ name, className, style }: { name: string; className?: string; style?: CSSProperties }) {
  const I = ICONS[name] ?? BookOpenCheck;
  return <I className={className} style={style} aria-hidden />;
}
