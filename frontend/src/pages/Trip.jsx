import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Braces,
  Check,
  ChevronDown,
  FileQuestion,
  Info,
  Plus,
  RotateCcw,
  Save,
  SearchCheck,
  SlidersHorizontal,
  ThumbsDown,
  XCircle,
} from 'lucide-react'
import { api } from '../api.js'
import { humanize, money, TINT, TOOL_ORDER, TOOLS } from '../helpers/format.js'
import TripHeader from '../components/TripHeader.jsx'
import Stepper from '../components/Stepper.jsx'
import BudgetTracker from '../components/BudgetTracker.jsx'
import OptionCard from '../components/OptionCard.jsx'
import { Alert, ConfirmDialog, EmptyState, PageLoader, Spinner, WorkingOverlay } from '../components/ui.jsx'

export default function Trip() {
  const { threadId } = useParams()
  const [trip, setTrip] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    setTrip(null)
    setError(null)
    api
      .getPlan(threadId)
      .then((t) => !cancelled && setTrip(t))
      .catch((e) => !cancelled && setError(e))
    return () => {
      cancelled = true
    }
  }, [threadId])

  if (error) {
    return (
      <EmptyState
        icon={FileQuestion}
        title={error.status === 404 ? 'Trip not found' : 'Could not load this trip'}
        action={
          <Link to="/trips" className="btn-primary">
            Back to my trips
          </Link>
        }
      >
        {error.status === 404 ? 'It may have been deleted, or it belongs to another browser.' : error.message}
      </EmptyState>
    )
  }
  if (!trip) return <PageLoader label="Loading your trip…" />

  const step = trip.status === 'executed' ? 2 : 1
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link to="/trips" className="btn-ghost -ml-3">
          <ArrowLeft className="h-4 w-4" /> My trips
        </Link>
        <div className="w-full sm:w-auto sm:min-w-[420px]">
          <Stepper current={step} />
        </div>
      </div>

      <TripHeader plan={trip.plan || trip} status={trip.status} />

      {trip.status === 'draft' && <Review trip={trip} onDone={setTrip} />}
      {trip.status === 'executed' && <Results trip={trip} onSaved={setTrip} />}
      {trip.status === 'rejected' && <Rejected />}
      {!['draft', 'executed', 'rejected'].includes(trip.status) && (
        <Alert kind="warning" title={`This trip is ${trip.status}.`} />
      )}

      {trip.user_request && <OriginalRequest text={trip.user_request} />}
    </div>
  )
}

/* ------------------------------------------------------------------ Review */

function Review({ trip, onDone }) {
  const navigate = useNavigate()
  const [plan, setPlan] = useState(() => structuredClone(trip.plan))
  const [jsonMode, setJsonMode] = useState(false)
  const [jsonText, setJsonText] = useState('')
  const [busy, setBusy] = useState(null) // 'approve' | 'reject'
  const [error, setError] = useState(null)
  const [confirmReject, setConfirmReject] = useState(false)

  const setTop = (key, value) => setPlan((p) => ({ ...p, [key]: value }))
  const setArg = (i, key, value) =>
    setPlan((p) => ({
      ...p,
      tool_calls: p.tool_calls.map((c, j) => (j === i ? { ...c, args: { ...c.args, [key]: value } } : c)),
    }))

  function toggleJson() {
    if (!jsonMode) {
      setJsonText(JSON.stringify(plan, null, 2))
      setJsonMode(true)
      setError(null)
      return
    }
    try {
      setPlan(JSON.parse(jsonText))
      setJsonMode(false)
      setError(null)
    } catch (e) {
      setError(`The JSON isn't valid yet: ${e.message}`)
    }
  }

  async function approve() {
    let toSend = plan
    if (jsonMode) {
      try {
        toSend = JSON.parse(jsonText)
      } catch (e) {
        return setError(`The JSON isn't valid: ${e.message}`)
      }
    } else {
      const missing = emptyNumericFields(plan, trip.plan)
      if (missing.length) return setError(`Fill in these fields first:\n${missing.join('\n')}`)
    }
    setError(null)
    setBusy('approve')
    try {
      onDone(await api.approvePlan(trip.thread_id, toSend))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setError(e.message)
      setBusy(null)
    }
  }

  async function reject() {
    setBusy('reject')
    try {
      onDone(await api.rejectPlan(trip.thread_id))
    } catch (e) {
      setError(e.message)
      setBusy(null)
    }
    setConfirmReject(false)
  }

  const allocated = (plan.tool_calls || []).reduce((s, c) => s + (Number(c.args?.budget_usd) || 0), 0)
  const overAllocated = allocated > Number(plan.budget_usd)

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      {busy === 'approve' && (
        <WorkingOverlay
          title="Searching for options"
          steps={['Searching flights', 'Comparing hotels', 'Finding car rentals', 'Picking activities']}
        />
      )}
      <ConfirmDialog
        open={confirmReject}
        title="Reject this plan?"
        message="No searches will run. The trip stays in My trips as rejected."
        confirmLabel="Reject plan"
        busy={busy === 'reject'}
        onConfirm={reject}
        onCancel={() => setConfirmReject(false)}
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Review the plan</h2>
            <p className="text-sm text-slate-500">
              Adjust anything you like. These are the searches the agent will run once you approve.
            </p>
          </div>
          <button className="btn-secondary" onClick={toggleJson}>
            {jsonMode ? <SlidersHorizontal className="h-4 w-4" /> : <Braces className="h-4 w-4" />}
            {jsonMode ? 'Back to form' : 'Edit as JSON'}
          </button>
        </div>

        {jsonMode ? (
          <div className="card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
              <Braces className="h-3.5 w-3.5" /> Advanced: the full plan sent to the agent
            </div>
            <textarea
              spellCheck={false}
              className="block h-[460px] w-full resize-y bg-slate-950 p-4 font-mono text-[13px] leading-relaxed text-slate-100 focus:outline-none"
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
            />
          </div>
        ) : (
          <>
            <div className="card grid gap-4 p-5 sm:grid-cols-2">
              <ArgField label="Trip title" value={plan.trip_title} onChange={(v) => setTop('trip_title', v)} />
              <ArgField
                label="Total budget"
                value={plan.budget_usd}
                money
                onChange={(v) => setTop('budget_usd', v)}
              />
              <ArgField label="Depart date" value={plan.depart_date} date onChange={(v) => setTop('depart_date', v)} />
              <ArgField label="Return date" value={plan.return_date} date onChange={(v) => setTop('return_date', v)} />
            </div>

            {(plan.tool_calls || []).map((call, i) => (
              <ToolCallCard
                key={`${call.name}-${i}`}
                call={call}
                original={trip.plan.tool_calls?.[i]?.args}
                onArg={(k, v) => setArg(i, k, v)}
              />
            ))}
          </>
        )}

        {error && <Alert kind="error" title="Can't approve yet">{error}</Alert>}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="card p-5">
          <h3 className="font-semibold text-slate-900">Budget split</h3>
          <p className="mt-0.5 text-xs text-slate-500">How the agent divided your {money(plan.budget_usd)}</p>
          <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
            {(plan.tool_calls || []).map((c, i) => {
              const meta = TOOLS[c.name]
              const v = Number(c.args?.budget_usd) || 0
              if (!meta || !v) return null
              return (
                <div
                  key={i}
                  className={`${TINT[meta.tint].bar} transition-all`}
                  style={{ width: `${(v / Math.max(allocated, plan.budget_usd || 1)) * 100}%` }}
                />
              )
            })}
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {(plan.tool_calls || []).map((c, i) => {
              const meta = TOOLS[c.name]
              const Icon = meta?.icon || Info
              return (
                <li key={i} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-600">
                    <Icon className={`h-4 w-4 ${meta ? TINT[meta.tint].text : 'text-slate-400'}`} />
                    {meta?.label || c.name}
                  </span>
                  <span className="font-semibold text-slate-900">{money(c.args?.budget_usd)}</span>
                </li>
              )
            })}
            <li className="flex items-center justify-between border-t border-slate-100 pt-2">
              <span className="text-slate-500">Allocated</span>
              <span className={`font-bold ${overAllocated ? 'text-rose-600' : 'text-slate-900'}`}>
                {money(allocated)}
              </span>
            </li>
          </ul>
          {overAllocated && (
            <Alert kind="warning" className="mt-4">
              The categories add up to more than the total budget.
            </Alert>
          )}
        </div>

        <div className="card space-y-2 p-5">
          <button className="btn-primary w-full" onClick={approve} disabled={!!busy}>
            <SearchCheck className="h-4 w-4" /> Approve & search
          </button>
          <button className="btn-danger w-full" onClick={() => setConfirmReject(true)} disabled={!!busy}>
            <ThumbsDown className="h-4 w-4" /> Reject plan
          </button>
          <button className="btn-ghost w-full" onClick={() => navigate('/')} disabled={!!busy}>
            <RotateCcw className="h-4 w-4" /> Start over
          </button>
          <p className="pt-1 text-center text-[11px] text-slate-400">
            Nothing is booked. Approving runs the searches only.
          </p>
        </div>
      </aside>
    </div>
  )
}

// Field kinds come from the plan as the server sent it, never from the value being
// edited: a cleared number field must stay a number field (else "5" is sent as a string).
const NUMERIC_KEYS = new Set(['nights', 'days'])
const isNumericArg = (key, original) =>
  typeof original === 'number' || key.endsWith('_usd') || NUMERIC_KEYS.has(key)

/** Labels of numeric fields left empty in the form, e.g. ["Hotels: Nights"]. */
function emptyNumericFields(plan, original) {
  const missing = []
  if (plan.budget_usd === '' || plan.budget_usd == null) missing.push('Total budget')
  ;(plan.tool_calls || []).forEach((c, i) => {
    const orig = original.tool_calls?.[i]?.args || {}
    for (const [k, v] of Object.entries(c.args || {})) {
      if (isNumericArg(k, orig[k]) && (v === '' || v == null || Number.isNaN(v)))
        missing.push(`${TOOLS[c.name]?.label || c.name}: ${humanize(k)}`)
    }
  })
  return missing
}

function ToolCallCard({ call, original = {}, onArg }) {
  const meta = TOOLS[call.name]
  const tint = meta ? TINT[meta.tint] : TINT.sky
  const Icon = meta?.icon || Info
  const entries = Object.entries(call.args || {})

  return (
    <div className="card p-5 animate-fade-up">
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 place-items-center rounded-xl ${tint.bg} ${tint.text}`}>
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h3 className="font-semibold text-slate-900">{meta?.label || call.name}</h3>
          <p className="text-xs text-slate-500">
            {meta ? `Search ${meta.label.toLowerCase()} with these settings` : 'Unknown tool. It will be reported as an error.'}
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map(([k, v]) => (
          <ArgField
            key={k}
            label={humanize(k)}
            value={Array.isArray(v) ? v.join(', ') : v}
            money={k.endsWith('_usd')}
            date={k.includes('date')}
            number={isNumericArg(k, original[k])}
            onChange={(nv) => onArg(k, nv)}
          />
        ))}
      </div>
    </div>
  )
}

function ArgField({ label, value, onChange, money: isMoney, date, number }) {
  const numeric = Boolean(isMoney || number)
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="relative">
        {isMoney && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-slate-400">$</span>
        )}
        <input
          className={`input ${isMoney ? 'pl-7' : ''}`}
          type={date ? 'date' : numeric ? 'number' : 'text'}
          min={numeric ? 0 : undefined}
          value={value ?? ''}
          onChange={(e) => {
            const raw = e.target.value
            onChange(numeric ? (raw === '' ? '' : Math.round(Number(raw))) : raw)
          }}
        />
      </div>
    </label>
  )
}

/* ----------------------------------------------------------------- Results */

function Results({ trip, onSaved }) {
  const results = trip.execution?.results || []
  const byTool = useMemo(() => {
    const out = {}
    for (const r of results) if (!r.error && TOOLS[r.tool]) out[r.tool] = r.results || []
    return out
  }, [results])
  const errors = results.filter((r) => r.error)

  const initial = useMemo(() => {
    const s = trip.execution?.selections || {}
    return { flight: s.flight ?? null, hotel: s.hotel ?? null, car: s.car ?? null, activities: s.activities || [] }
  }, [trip.execution])

  const [sel, setSel] = useState(initial)
  const [tab, setTab] = useState(() => TOOL_ORDER.find((t) => byTool[t]?.length) || TOOL_ORDER[0])
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState(null)

  const dirty = JSON.stringify(sel) !== JSON.stringify(initial)

  const toggle = useCallback((tool, i) => {
    const key = TOOLS[tool].key
    setSaveMsg(null)
    setSel((s) =>
      TOOLS[tool].multi
        ? { ...s, [key]: s[key].includes(i) ? s[key].filter((x) => x !== i) : [...s[key], i].sort((a, b) => a - b) }
        : { ...s, [key]: s[key] === i ? null : i },
    )
  }, [])

  const isSelected = (tool, i) => {
    const v = sel[TOOLS[tool].key]
    return TOOLS[tool].multi ? v.includes(i) : v === i
  }

  const costs = useMemo(() => {
    const out = {}
    for (const tool of TOOL_ORDER) {
      const meta = TOOLS[tool]
      const opts = byTool[tool] || []
      const v = sel[meta.key]
      const idx = meta.multi ? v : v == null ? [] : [v]
      out[tool] = idx.reduce((s, i) => s + (opts[i]?.[meta.cost] || 0), 0)
    }
    return out
  }, [byTool, sel])

  async function save() {
    setSaving(true)
    setSaveMsg(null)
    try {
      onSaved(await api.saveSelections(trip.thread_id, sel))
      setSaveMsg({ kind: 'success', text: 'Selections saved.' })
    } catch (e) {
      setSaveMsg({ kind: 'error', text: e.message })
    } finally {
      setSaving(false)
    }
  }

  const opts = byTool[tab] || []
  const cheapest = TOOLS[tab].multi
    ? -1
    : opts.reduce((best, o, i, a) => (best < 0 || o[TOOLS[tab].cost] < a[best][TOOLS[tab].cost] ? i : best), -1)

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <Alert kind="success" title="Your options are ready">
          Pick one flight, hotel and car, plus as many activities as you like. The budget updates as you go.
        </Alert>

        {errors.map((e, i) => (
          <Alert key={i} kind="error" title={`${TOOLS[e.tool]?.label || e.tool || 'Search'} failed`}>
            {e.error}
          </Alert>
        ))}

        <div className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
          {TOOL_ORDER.map((t) => {
            const meta = TOOLS[t]
            const Icon = meta.icon
            const n = byTool[t]?.length || 0
            const picked = meta.multi ? sel[meta.key].length > 0 : sel[meta.key] != null
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition ${
                  tab === t ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                {meta.label}
                <span
                  className={`rounded-full px-1.5 text-[11px] ${
                    tab === t ? 'bg-white/20' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {n}
                </span>
                {picked && <Check className="h-3.5 w-3.5 text-emerald-400" strokeWidth={3} />}
              </button>
            )
          })}
        </div>

        {opts.length ? (
          <div className="space-y-3" key={tab}>
            {TOOLS[tab].multi && (
              <p className="text-xs font-medium text-slate-500">You can choose several activities.</p>
            )}
            {opts.map((o, i) => (
              <div key={i} className="animate-fade-up" style={{ animationDelay: `${i * 0.05}s` }}>
                <OptionCard
                  tool={tab}
                  option={o}
                  selected={isSelected(tab, i)}
                  onToggle={() => toggle(tab, i)}
                  badge={i === cheapest ? 'Lowest price' : TOOLS[tab].multi && i === 0 ? 'Top rated' : null}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="card p-10 text-center text-sm text-slate-500">
            No {TOOLS[tab].label.toLowerCase()} options for this trip.
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <BudgetTracker budget={trip.budget_usd} costs={costs} />
        <div className="card space-y-2 p-5">
          <button className="btn-primary w-full" onClick={save} disabled={saving || !dirty}>
            {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {dirty ? 'Save selections' : 'Selections saved'}
          </button>
          <Link to="/" className="btn-secondary w-full">
            <Plus className="h-4 w-4" /> Plan another trip
          </Link>
          {saveMsg && <Alert kind={saveMsg.kind}>{saveMsg.text}</Alert>}
        </div>
      </aside>
    </div>
  )
}

/* ---------------------------------------------------------------- Rejected */

function Rejected() {
  return (
    <EmptyState
      icon={XCircle}
      title="This plan was rejected"
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/" className="btn-primary">
            <Plus className="h-4 w-4" /> Plan another trip
          </Link>
          <Link to="/trips" className="btn-secondary">
            My trips
          </Link>
        </div>
      }
    >
      No searches were run. Start a new request whenever you're ready.
    </EmptyState>
  )
}

function OriginalRequest({ text }) {
  return (
    <details className="card group p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-slate-700">
        Your original request
        <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
      </summary>
      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">{text}</p>
    </details>
  )
}
