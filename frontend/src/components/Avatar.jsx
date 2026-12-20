import { getInitials } from '../utils/format.js';

const TONE_CLASSES = {
  primary: 'bg-slate-900 text-white border-slate-900',
  accent: 'bg-teal-50 text-teal-800 border-teal-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[11px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
};

export default function Avatar({ name, tone = 'neutral', size = 'sm' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-semibold tracking-tight select-none ${
        TONE_CLASSES[tone] ?? TONE_CLASSES.neutral
      } ${SIZE_CLASSES[size] ?? SIZE_CLASSES.sm}`}
    >
      {getInitials(name)}
    </span>
  );
}
