import type { ReactNode } from 'react';

export const inputClass =
  'w-full border-2 border-black bg-white px-3 py-2 text-base placeholder:text-black/40 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black';

export const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 border-2 border-black bg-black px-4 py-2 text-xs font-bold uppercase tracking-widest text-white';

export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 border-2 border-black bg-white px-4 py-2 text-xs font-bold uppercase tracking-widest text-black';

export const linkClass =
  'text-xs font-bold uppercase tracking-wider underline decoration-2 underline-offset-4';

export const labelClass =
  'text-[11px] font-bold uppercase tracking-widest';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-black pb-3">
      <div>
        <h1 className="text-2xl font-bold uppercase tracking-wide">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function Section({
  title,
  hint,
  aside,
  children,
}: {
  title: string;
  hint?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-2 border-black bg-white">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black px-4 py-2">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest">{title}</h2>
          {hint ? <p className="text-[11px]">{hint}</p> : null}
        </div>
        {aside}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <label className={labelClass} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="text-[11px]">{hint}</p> : null}
    </div>
  );
}

export function Row({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-black/30 py-1 last:border-0">
      <dt className="text-sm">{label}</dt>
      <dd className={`font-mono text-sm ${strong ? 'font-bold' : ''}`}>
        {value}
      </dd>
    </div>
  );
}

export function ProgressBar({
  percent,
  label,
}: {
  percent: number;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-3 flex-1 border-2 border-black"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="h-full bg-black" style={{ width: `${percent}%` }} />
      </div>
      <span className="w-10 text-right font-mono text-xs">{percent}%</span>
    </div>
  );
}
