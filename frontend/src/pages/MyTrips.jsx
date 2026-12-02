import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BarChart3, CalendarDays, Luggage, Play, Plus, Trash2 } from 'lucide-react'
import { api } from '../api.js'
import { formatDate, money, timeAgo } from '../helpers/format.js'
import { Alert, ConfirmDialog, EmptyState, PageLoader, StatusBadge } from '../components/ui.jsx'

const FILTERS = [
  ['all', 'All'],
  ['draft', 'Awaiting approval'],
  ['executed', 'Results ready'],
  ['rejected', 'Rejected'],
]

const SORTS = {
  newest: ['Newest first', (a, b) => b.created_at.localeCompare(a.created_at)],
  oldest: ['Oldest first', (a, b) => a.created_at.localeCompare(b.created_at)],
  budgetDesc: ['Budget: high to low', (a, b) => b.budget_usd - a.budget_usd],
  budgetAsc: ['Budget: low to high', (a, b) => a.budget_usd - b.budget_usd],
}

export default function MyTrips() {
  const [plans, setPlans] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('newest')
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .listPlans()
      .then((p) => !cancelled && setPlans(p))
      .catch((e) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [])

  const counts = useMemo(() => {
    const c = { all: plans?.length || 0 }
    for (const p of plans || []) c[p.status] = (c[p.status] || 0) + 1
    return c
  }, [plans])

  const visible = useMemo(() => {
    const list = (plans || []).filter((p) => filter === 'all' || p.status === filter)
    return [...list].sort(SORTS[sort][1])
  }, [plans, filter, sort])

  async function confirmDelete() {
    setDeleting(true)
    try {
      await api.deletePlan(toDelete.thread_id)
      setPlans((ps) => ps.filter((p) => p.thread_id !== toDelete.thread_id))
      setToDelete(null)
    } catch (e) {
      setError(e.message)
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  if (error && !plans) return <Alert kind="error" title="Could not load your trips">{error}</Alert>
  if (!plans) return <PageLoader label="Loading your trips…" />

  return (
    <div>
      <ConfirmDialog
        open={!!toDelete}
        title="Delete this trip?"
        message={toDelete ? `"${toDelete.trip_title}" and its results will be removed permanently.` : ''}
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">My trips</h1>
          <p className="mt-1 text-sm text-slate-500">Plans you've drafted in this browser.</p>
        </div>
        <Link to="/" className="btn-primary">
          <Plus className="h-4 w-4" /> New trip
        </Link>
      </div>

      {error && <Alert kind="error" className="mt-4">{error}</Alert>}

      {plans.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={Luggage}
            title="No trips yet"
            action={
              <Link to="/" className="btn-primary">
                <Plus className="h-4 w-4" /> Plan your first trip
              </Link>
            }
          >
            Describe a trip and the agent will draft a plan for you to review.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                    filter === key
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {label}
                  <span className="ml-1.5 text-xs opacity-60">{counts[key] || 0}</span>
                </button>
              ))}
            </div>
            <select className="input w-auto py-2" value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, [label]]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {visible.length === 0 ? (
            <div className="card mt-6 p-10 text-center text-sm text-slate-500">No trips match this filter.</div>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((p, i) => (
                <TripCard key={p.thread_id} plan={p} index={i} onDelete={() => setToDelete(p)} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function TripCard({ plan, index, onDelete }) {
  const to = `/trips/${plan.thread_id}`
  return (
    <article
      className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md animate-fade-up"
      style={{ animationDelay: `${Math.min(index, 8) * 0.04}s` }}
    >
      <div className="flex items-start justify-between gap-2">
        <StatusBadge status={plan.status} />
        <span className="text-xs text-slate-400">{timeAgo(plan.created_at)}</span>
      </div>

      <Link to={to} className="mt-4 block">
        <h3 className="line-clamp-2 text-lg font-semibold text-slate-900 group-hover:text-indigo-700">
          {plan.trip_title}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
          {plan.origin} <ArrowRight className="h-3.5 w-3.5 text-slate-400" /> {plan.destination}
        </p>
      </Link>

      <div className="mt-4 space-y-1.5 text-sm text-slate-500">
        <p className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-slate-400" />
          {formatDate(plan.depart_date, { month: 'short', day: 'numeric' })} – {formatDate(plan.return_date)}
        </p>
        <p className="flex items-center justify-between">
          <span>
            Budget <span className="font-semibold text-slate-800">{money(plan.budget_usd)}</span>
          </span>
          {plan.total_cost != null && (
            <span>
              Selected <span className="font-semibold text-slate-800">{money(plan.total_cost)}</span>
            </span>
          )}
        </p>
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
        {plan.status === 'draft' && (
          <Link to={to} className="btn-primary flex-1 py-2">
            <Play className="h-4 w-4" /> Resume
          </Link>
        )}
        {plan.status === 'executed' && (
          <Link to={to} className="btn-primary flex-1 py-2">
            <BarChart3 className="h-4 w-4" /> Results
          </Link>
        )}
        {plan.status !== 'draft' && plan.status !== 'executed' && (
          <Link to={to} className="btn-secondary flex-1 py-2">
            View
          </Link>
        )}
        <button className="btn-ghost px-3 py-2 text-slate-400 hover:text-rose-600" onClick={onDelete} aria-label="Delete trip">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </article>
  )
}
