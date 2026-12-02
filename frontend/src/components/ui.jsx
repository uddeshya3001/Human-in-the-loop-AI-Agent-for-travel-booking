import { useEffect } from 'react'
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react'

const STATUS = {
  draft: { label: 'Awaiting approval', cls: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  approved: { label: 'Approved', cls: 'bg-sky-50 text-sky-700 ring-sky-600/20' },
  executed: { label: 'Results ready', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  rejected: { label: 'Rejected', cls: 'bg-rose-50 text-rose-700 ring-rose-600/20' },
}

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: status, cls: 'bg-slate-100 text-slate-600 ring-slate-500/20' }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${s.cls}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {s.label}
    </span>
  )
}

const ALERT = {
  error: { icon: XCircle, cls: 'border-rose-200 bg-rose-50 text-rose-800' },
  warning: { icon: AlertTriangle, cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  success: { icon: CheckCircle2, cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  info: { icon: Info, cls: 'border-indigo-200 bg-indigo-50 text-indigo-800' },
}

export function Alert({ kind = 'info', title, children, className = '' }) {
  const { icon: Icon, cls } = ALERT[kind]
  return (
    <div className={`flex gap-3 rounded-xl border px-4 py-3 text-sm ${cls} ${className}`} role="alert">
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="whitespace-pre-line opacity-90">{children}</div>}
      </div>
    </div>
  )
}

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin ${className}`} />
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="grid place-items-center py-24 text-slate-500">
      <Spinner className="h-7 w-7 text-indigo-500" />
      <p className="mt-3 text-sm">{label}</p>
    </div>
  )
}

/** Full-screen overlay shown while the agent is working. */
export function WorkingOverlay({ title, steps = [] }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-sm p-6 text-center animate-fade-up">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/30">
          <Spinner className="h-7 w-7" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-slate-900">{title}</h3>
        {steps.length > 0 && (
          <ul className="mt-4 space-y-2 text-left text-sm text-slate-600">
            {steps.map((s, i) => (
              <li
                key={s}
                className="flex items-center gap-2 animate-fade-up"
                style={{ animationDelay: `${i * 0.9}s` }}
              >
                <CheckCircle2 className="h-4 w-4 text-indigo-500" />
                {s}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', onConfirm, onCancel, busy }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="card w-full max-w-md p-6 animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className="btn bg-rose-600 text-white hover:bg-rose-500" onClick={onConfirm} disabled={busy}>
            {busy && <Spinner className="h-4 w-4" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="card flex flex-col items-center px-6 py-16 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-500">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-900">{title}</h3>
      {children && <p className="mt-1 max-w-md text-sm text-slate-500">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
