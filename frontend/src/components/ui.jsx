import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";

/* ---------- buttons ---------- */
const BTN = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "bg-white text-navy border border-line hover:bg-brand-soft",
  ghost: "text-brand hover:bg-brand-soft",
  danger: "bg-bad text-white hover:bg-[#962a21]",
};
export const btnClass = (variant = "primary", extra = "") =>
  `inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-h-10 ${BTN[variant]} ${extra}`;

export function Button({ variant = "primary", loading, children, className = "", disabled, ...rest }) {
  return (
    <button className={btnClass(variant, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <Spinner size={14} />}
      {children}
    </button>
  );
}
export const LinkButton = ({ variant = "primary", className = "", ...rest }) => <Link className={btnClass(variant, className)} {...rest} />;

/* ---------- feedback ---------- */
export function Spinner({ size = 18 }) {
  return (
    <svg className="spin" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
export const PageLoader = ({ label = "Loading…" }) => (
  <div role="status" className="flex items-center justify-center gap-3 py-20 text-muted"><Spinner size={22} />{label}</div>
);

export function ErrorBanner({ error, onRetry, className = "" }) {
  if (!error) return null;
  return (
    <div role="alert" className={`flex items-start justify-between gap-4 rounded-md border border-bad/30 bg-bad-soft px-4 py-3 text-sm text-bad ${className}`}>
      <span>{error.message || String(error)}</span>
      {onRetry && <button onClick={onRetry} className="shrink-0 font-semibold underline">Try again</button>}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-white px-6 py-14 text-center">
      <h3 className="text-lg font-semibold text-navy">{title}</h3>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

const TONES = { neutral: "bg-paper text-muted border-line", brand: "bg-brand-soft text-brand-dark border-brand/20", ok: "bg-ok-soft text-ok border-ok/20", warn: "bg-warn-soft text-warn border-warn/20", bad: "bg-bad-soft text-bad border-bad/20" };
export const Badge = ({ tone = "neutral", children }) => (
  <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>
);

/* ---------- progress: one segment per lesson ---------- */
export function Segments({ total, done, label = "Progress", className = "" }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  const many = total > 36;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className={`flex h-2.5 gap-[3px] ${className}`}>
      {total === 0 && <span className="h-full flex-1 rounded-sm bg-line" />}
      {!many && Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-full flex-1 rounded-sm ${i < done ? "bg-brand" : "bg-line"}`} />
      ))}
      {many && (
        <span className="relative h-full flex-1 overflow-hidden rounded-sm bg-line">
          <span className="absolute inset-y-0 left-0 bg-brand" style={{ width: `${pct}%` }} />
        </span>
      )}
    </div>
  );
}

/* ---------- forms ---------- */
export function TextField({ label, error, hint, as = "input", className = "", children, ...rest }) {
  const id = useId();
  const Tag = as;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-navy">{label}</label>
      <Tag id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : hint ? `${id}-h` : undefined}
        className={`w-full rounded-md border bg-white px-3 py-2 text-sm min-h-10 ${error ? "border-bad" : "border-line"} focus:border-brand`} {...rest}>
        {children}
      </Tag>
      {error ? <p id={`${id}-e`} className="mt-1 text-xs text-bad">{error}</p> : hint ? <p id={`${id}-h`} className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/* ---------- pagination ---------- */
export function Pagination({ page, pages, total, onPage }) {
  if (!total) return null;
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-between gap-3 text-sm text-muted">
      <span>{total} result{total === 1 ? "" : "s"}</span>
      <div className="flex items-center gap-2">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <span aria-live="polite">Page {page} of {pages}</span>
        <Button variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </nav>
  );
}

/* ---------- modal ---------- */
export function Modal({ open, title, onClose, children, wide }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    const first = ref.current?.querySelector("input, textarea, select");
    (first || ref.current)?.focus(); // focus once, when the dialog opens (not on every re-render)
    const onKey = (e) => e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus?.(); };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-xl bg-white p-6 shadow-xl sm:rounded-xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-xl font-bold text-navy">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="-m-1 rounded p-1 text-muted hover:text-navy">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = "Delete", onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="text-sm text-muted">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" loading={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

/* ---------- toasts ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, tone = "ok") => {
    const id = Math.random();
    setItems((x) => [...x, { id, message, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="fixed bottom-20 left-1/2 z-[60] flex -translate-x-1/2 flex-col gap-2 md:bottom-6">
        {items.map((t) => (
          <div key={t.id} className={`rounded-md px-4 py-2.5 text-sm font-medium text-white shadow-lg ${t.tone === "ok" ? "bg-ok" : "bg-bad"}`}>{t.message}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const PageHeader = ({ title, children, sub }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
    {children && <div className="flex gap-2">{children}</div>}
  </div>
);

export const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function MoveButtons({ first, last, onMove, label }) {
  const cls = "rounded px-1.5 py-0.5 text-xs leading-none text-muted hover:bg-brand-soft hover:text-brand disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <span className="inline-flex flex-col">
      <button type="button" className={cls} disabled={first} onClick={() => onMove("up")} aria-label={`Move ${label} up`}>▲</button>
      <button type="button" className={cls} disabled={last} onClick={() => onMove("down")} aria-label={`Move ${label} down`}>▼</button>
    </span>
  );
}
