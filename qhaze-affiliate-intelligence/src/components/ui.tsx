import { Component, createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink as ExtIcon, Info, Loader2, X } from 'lucide-react';
import { tKey, translate, useI18n } from '@/i18n/i18n';
import type { StringKey } from '@/i18n/strings';
import { formatMoney, formatSignedMoney } from '@/lib/money';
import type { Competition, DataStatus, Fact, Marketplace, Rating, TrendStatus } from '@/lib/types';
import { useSettings } from '@/hooks/data';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function PageHeader({ title, subtitle, actions, icon }: { title: string; subtitle?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 text-xl font-semibold tracking-tight sm:text-2xl">
          {icon && <span className="text-primary">{icon}</span>}
          {title}
        </h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 no-print">{actions}</div>}
    </header>
  );
}

const STATUS_STYLE: Record<DataStatus, string> = {
  VERIFIED: 'border-success/40 bg-success/10 text-success',
  ESTIMATED: 'border-accent/40 bg-accent/10 text-accent',
  UNVERIFIED: 'border-warning/40 bg-warning/10 text-warning',
  UNAVAILABLE: 'border-border bg-surface-2 text-muted',
};

export function StatusBadge({ status, compact }: { status: DataStatus; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <span
      className={cx('inline-flex shrink-0 items-center rounded border px-1.5 py-px font-mono text-[10px] font-semibold tracking-wide', STATUS_STYLE[status])}
      title={t(`status.help.${status}` as StringKey)}
      data-status={status}
    >
      {compact ? t(`status.${status}` as StringKey) : t(`status.${status}` as StringKey)}
    </span>
  );
}

export function useMoney() {
  const s = useSettings();
  const { lang } = useI18n();
  return useCallback((v: number | null | undefined) => formatMoney(v, s.currency, s.currencyRate, lang), [s.currency, s.currencyRate, lang]);
}

export function useSignedMoney() {
  const s = useSettings();
  const { lang } = useI18n();
  return useCallback((v: number | null | undefined) => formatSignedMoney(v, s.currency, s.currencyRate, lang), [s.currency, s.currencyRate, lang]);
}

export function FactValue({ fact, kind, hideBadge }: { fact: Fact<number>; kind: 'money' | 'pct' | 'int' | 'rating'; hideBadge?: boolean }) {
  const money = useMoney();
  const { lang } = useI18n();
  const v = fact.value;
  const text = v === null ? '—' : kind === 'money' ? money(v) : kind === 'pct' ? `${v.toLocaleString(lang === 'ms' ? 'ms-MY' : 'en')}%` : kind === 'rating' ? `${v.toFixed(1)} ★` : Math.round(v).toLocaleString(lang === 'ms' ? 'ms-MY' : 'en');
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className="num">{text}</span>
      {!hideBadge && <StatusBadge status={fact.status} compact />}
    </span>
  );
}

const TREND_STYLE: Record<TrendStatus, string> = {
  exploding: 'text-[#f472b6] border-[#f472b6]/40 bg-[#f472b6]/10',
  rising: 'text-primary border-primary/40 bg-primary/10',
  stable: 'text-fg border-border bg-surface-2',
  evergreen: 'text-success border-success/40 bg-success/10',
  declining: 'text-danger border-danger/40 bg-danger/10',
  unknown: 'text-muted border-border bg-transparent',
};
export function TrendBadge({ trend }: { trend: TrendStatus }) {
  const { t } = useI18n();
  return <span className={cx('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium', TREND_STYLE[trend])} data-trend={trend}>{t(`trend.${trend}` as StringKey)}</span>;
}
export function CompetitionBadge({ level }: { level: Competition }) {
  const { t } = useI18n();
  const style = { low: 'text-success', medium: 'text-warning', high: 'text-danger', unknown: 'text-muted' }[level];
  return <span className={cx('text-xs font-medium', style)}>{t(`comp.${level}` as StringKey)}</span>;
}
const MK_STYLE: Record<Marketplace, string> = { tiktok: 'bg-[#25F4EE]/15 text-[#7ef3ef]', shopee: 'bg-[#EE4D2D]/15 text-[#ff8a70]', lazada: 'bg-[#4f46e5]/20 text-[#a5b4fc]', other: 'bg-surface-2 text-muted' };
export function MarketplaceBadge({ m }: { m: Marketplace }) {
  const { t } = useI18n();
  return <span className={cx('inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold', MK_STYLE[m])}>{t(`mk.${m}` as StringKey)}</span>;
}

export function ScoreRing({ score, size = 56, confidence }: { score: number; size?: number; confidence?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const color = score >= 75 ? 'rgb(52 211 153)' : score >= 60 ? 'rgb(167 139 250)' : score >= 40 ? 'rgb(251 191 36)' : 'rgb(154 150 168)';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} data-score={score} title={confidence !== undefined ? `${score}/100 · ${confidence}%` : `${score}/100`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(var(--border))" strokeWidth="4" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth="4" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-sm font-semibold" style={{ fontSize: size < 48 ? 11 : 14 }}>{score}</span>
    </div>
  );
}

export function BarList({ items, empty }: { items: { label: string; value: number; hint?: string; onClick?: () => void }[]; empty?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length || items.every((i) => i.value === 0)) return <p className="text-sm text-muted">{empty ?? '—'}</p>;
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.label}>
          <button type="button" onClick={i.onClick} disabled={!i.onClick} className="group w-full text-left disabled:cursor-default">
            <div className="mb-1 flex justify-between gap-3 text-xs">
              <span className="truncate text-fg/90 group-enabled:group-hover:text-primary">{i.label}</span>
              <span className="num text-muted">{i.hint ?? i.value}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${(i.value / max) * 100}%` }} />
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Stat({ label, value, hint, icon, tone = 'primary', testId }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode; tone?: 'primary' | 'accent' | 'success' | 'warning'; testId?: string }) {
  const toneCls = { primary: 'text-primary bg-primary/10', accent: 'text-accent bg-accent/10', success: 'text-success bg-success/10', warning: 'text-warning bg-warning/10' }[tone];
  return (
    <div className="card card-pad" data-testid={testId}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        {icon && <span className={cx('grid h-8 w-8 place-items-center rounded-lg', toneCls)}>{icon}</span>}
      </div>
      <p className="mt-2 font-mono text-2xl font-semibold tracking-tight num" data-value>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center" data-testid="empty-state">
      {icon && <div className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">{icon}</div>}
      <p className="font-medium">{title}</p>
      {body && <div className="mt-1 max-w-md text-sm text-muted">{body}</div>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Loading() {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2 p-6 text-sm text-muted" role="status" data-testid="loading">
      <Loader2 className="h-4 w-4 animate-spin" /> {t('c.loading')}
    </div>
  );
}

export function Banner({ tone = 'info', children }: { tone?: 'info' | 'warning' | 'estimate'; children: ReactNode }) {
  const cls = { info: 'border-accent/30 bg-accent/5 text-fg/90', warning: 'border-warning/40 bg-warning/5 text-fg/90', estimate: 'border-accent/40 bg-accent/10 text-fg' }[tone];
  const Icon = tone === 'warning' ? AlertTriangle : Info;
  return (
    <div className={cx('flex gap-2.5 rounded-lg border px-3 py-2.5 text-sm', cls)} role="note">
      <Icon className={cx('mt-0.5 h-4 w-4 shrink-0', tone === 'warning' ? 'text-warning' : 'text-accent')} />
      <div>{children}</div>
    </div>
  );
}

export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const s = useSettings();
  const { t } = useI18n();
  const safe = /^https?:\/\//i.test(href) ? href : undefined;
  if (!safe) return <span className={className}>{children}</span>;
  return (
    <a href={safe} target={s.openLinksInNewTab ? '_blank' : undefined} rel="noopener noreferrer nofollow" className={cx('link inline-flex items-center gap-1', className)}>
      {children}
      <ExtIcon className="h-3 w-3 shrink-0" aria-hidden />
      <span className="sr-only">{t('c.external')}</span>
    </a>
  );
}

export function Field({ label, error, help, children, htmlFor }: { label: string; error?: string; help?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {help && !error && <p className="mt-1 text-xs text-muted">{help}</p>}
      {error && <p className="mt-1 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}

export function RatingPicker({ value, onChange, label }: { value: Rating; onChange: (r: Rating) => void; label: string }) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1">
      {([1, 2, 3, 4, 5] as const).map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${label} ${n}`} onClick={() => onChange(n)}
          className={cx('h-9 w-9 rounded-lg border text-sm font-semibold transition-colors', value !== null && n <= value ? 'border-primary/60 bg-primary/20 text-fg' : 'border-border bg-surface-2/50 text-muted hover:text-fg')}>
          {n}
        </button>
      ))}
      {value !== null && <button type="button" className="btn-ghost min-h-[36px] px-2 text-xs" onClick={() => onChange(null)}>{t('f.clearRating')}</button>}
    </div>
  );
}

export function Modal({ open, title, onClose, children, footer }: { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('button, input, select, textarea')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4 no-print" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} className="card max-h-[90vh] w-full max-w-lg overflow-auto rounded-b-none bg-surface p-5 sm:rounded-xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id={id} className="font-semibold">{title}</h2>
          <button type="button" className="btn-ghost -mr-2 -mt-2 min-h-[36px] px-2" onClick={onClose} aria-label="×"><X className="h-4 w-4" /></button>
        </div>
        <div className="text-sm text-fg/90">{children}</div>
        {footer && <div className="mt-5 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

/** Promise-based confirmation dialog (works where window.confirm is blocked, e.g. sandboxed frames). */
type ConfirmReq = { message: string; danger?: boolean; resolve: (ok: boolean) => void };
const ConfirmCtx = createContext<(message: string, danger?: boolean) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

type Toast = { id: number; text: string; tone: 'success' | 'error' | 'info' };
const ToastCtx = createContext<(text: string, tone?: Toast['tone']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [req, setReq] = useState<ConfirmReq | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const confirm = useCallback((message: string, danger?: boolean) => new Promise<boolean>((resolve) => setReq({ message, danger, resolve })), []);
  const toast = useCallback((text: string, tone: Toast['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 4500);
  }, []);
  const close = (ok: boolean) => { req?.resolve(ok); setReq(null); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      <ToastCtx.Provider value={toast}>
        {children}
        <Modal open={!!req} title={t('c.confirm')} onClose={() => close(false)}
          footer={<><button type="button" className="btn-secondary" onClick={() => close(false)}>{t('c.cancel')}</button><button type="button" data-testid="confirm-ok" className={req?.danger ? 'btn-danger' : 'btn-primary'} onClick={() => close(true)}>{t('c.yes')}</button></>}>
          <p>{req?.message}</p>
        </Modal>
        <div className="pointer-events-none fixed bottom-20 right-3 z-[60] flex w-[min(92vw,360px)] flex-col gap-2 lg:bottom-4 no-print" aria-live="polite">
          {toasts.map((x) => (
            <div key={x.id} role="status" data-testid="toast" className={cx('pointer-events-auto flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm shadow-lg backdrop-blur', x.tone === 'error' ? 'border-danger/50 bg-[#2a1517]/95' : 'border-border bg-surface-2/95')}>
              {x.tone === 'error' ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />}
              <span>{x.text}</span>
            </div>
          ))}
        </div>
      </ToastCtx.Provider>
    </ConfirmCtx.Provider>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode; lang: 'ms' | 'en' }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info.componentStack); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card card-pad m-4" role="alert">
        <p className="font-medium">{translate(this.props.lang, 'err.boundary')}</p>
        <p className="mt-1 font-mono text-xs text-muted">{this.state.error.message}</p>
        <button type="button" className="btn-secondary mt-3" onClick={() => location.reload()}>{translate(this.props.lang, 'err.reload')}</button>
      </div>
    );
  }
}

export const errorText = (t: ReturnType<typeof useI18n>['t'], code: string | undefined) => (code ? tKey(t, `c.${code}`) : undefined);
