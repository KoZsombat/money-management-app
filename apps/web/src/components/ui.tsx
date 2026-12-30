import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { Loader2, X } from 'lucide-react';
import { Link } from 'react-router-dom';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANT_CLASS: Record<Variant, string> = {
  primary: 'btn btn-primary',
  secondary: 'btn btn-secondary',
  ghost: 'btn btn-ghost',
  danger: 'btn btn-danger',
};

export function Button({
  variant = 'primary',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  loading?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type={type}
      className={`${VARIANT_CLASS[variant]} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <Loader2 size={16} className="animate-spin" aria-hidden />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

export function LinkButton({
  to,
  variant = 'primary',
  icon,
  children,
  className = '',
}: {
  to: string;
  variant?: Variant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link to={to} className={`${VARIANT_CLASS[variant]} ${className}`}>
      {icon}
      {children}
    </Link>
  );
}

export function Card({
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  return (
    <section className={`card ${className}`} {...rest}>
      {children}
    </section>
  );
}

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
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="type-section text-text">{title}</h1>
        {subtitle ? (
          <p className="mt-1.5 max-w-[68ch] text-[15px] leading-[1.55] text-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action}
    </header>
  );
}

export function SectionTitle({
  title,
  hint,
  aside,
}: {
  title: string;
  hint?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-text">
          {title}
        </h2>
        {hint ? (
          <p className="mt-1 max-w-[68ch] text-[13px] leading-[1.5] text-muted">
            {hint}
          </p>
        ) : null}
      </div>
      {aside}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-[13px] text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  className = '',
}: {
  items: { value: T; label: string; testId?: string }[];
  value: T;
  onChange: (next: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div className={`seg ${className}`} role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          className="seg-btn"
          aria-pressed={value === item.value}
          data-testid={item.testId}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Notice({
  tone = 'info',
  children,
  role,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error';
  children: ReactNode;
  role?: 'status' | 'alert';
}) {
  const toneClass =
    tone === 'success'
      ? 'border-main bg-main-subtle text-main'
      : tone === 'warning'
        ? 'border-warning/40 bg-accent-subtle text-accent'
        : tone === 'error'
          ? 'border-danger/40 bg-bg-subtle text-danger'
          : 'border-border bg-surface text-muted';
  return (
    <p
      className={`rounded-row border px-3 py-2 text-[13px] ${toneClass}`}
      role={role ?? (tone === 'error' ? 'alert' : 'status')}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      {children}
    </p>
  );
}

export function ProgressBar({
  percent,
  label,
}: {
  percent: number;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-2.5 flex-1 overflow-hidden rounded-pill border border-border bg-bg-subtle"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
      >
        <div
          className="h-full rounded-pill bg-main transition-[width] duration-[260ms] ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <span className="money w-11 text-right text-xs font-medium text-muted">
        {clamped}%
      </span>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

export function FullScreenLoader({ label }: { label: string }) {
  return (
    <main
      className="mx-auto flex min-h-dvh w-full max-w-[1040px] flex-col gap-4 px-4 py-10 lg:px-8"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">{label}</span>
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-48 w-full" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    </main>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="grid gap-2 rounded-tile bg-bg-subtle px-5 py-9 text-center">
      <p className="text-sm font-semibold text-text">{title}</p>
      <p className="mx-auto max-w-[48ch] text-[13px] text-muted">{body}</p>
      {action ? <div className="mt-2 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title,
  body,
  retryLabel,
  onRetry,
}: {
  title: string;
  body: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <div className="card mx-auto my-12 grid max-w-md gap-3 p-6 text-center">
      <p className="text-base font-semibold text-text">{title}</p>
      <p className="text-sm text-muted">{body}</p>
      <div className="flex justify-center">
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet-panel backdrop:bg-black/45"
      data-testid="dialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="grid gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2
            id={titleId}
            className="text-[20px] font-semibold leading-[1.2] tracking-[-0.02em] text-text"
          >
            {title}
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label={cancelLabel}
            data-testid="dialog-cancel"
            onClick={onClose}
          >
            <X size={18} aria-hidden />
          </button>
        </div>
        <p id={bodyId} className="text-sm text-muted">
          {body}
        </p>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            data-testid="dialog-confirm"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
