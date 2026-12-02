import { Lightbulb, PiggyBank } from 'lucide-react'
import { money, TINT, TOOLS, TOOL_ORDER } from '../helpers/format.js'

/**
 * Live budget for the selected options.
 * `costs` maps tool name -> selected cost for that category.
 */
export default function BudgetTracker({ budget, costs }) {
  const spent = TOOL_ORDER.reduce((sum, t) => sum + (costs[t] || 0), 0)
  const remaining = budget - spent
  const pct = budget > 0 ? (spent / budget) * 100 : 0
  const over = spent > budget

  const tone = over
    ? { text: 'text-rose-600', bar: 'bg-rose-500' }
    : pct > 90
      ? { text: 'text-amber-600', bar: 'bg-amber-500' }
      : { text: 'text-emerald-600', bar: 'bg-emerald-500' }

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
          <PiggyBank className="h-4 w-4" />
        </span>
        <h3 className="font-semibold text-slate-900">Budget tracker</h3>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
        <Metric label="Budget" value={money(budget)} />
        <Metric label="Selected" value={money(spent)} />
        <Metric label={over ? 'Over by' : 'Left'} value={money(Math.abs(remaining))} className={tone.text} />
      </div>

      <div className="mt-5">
        <div className="flex justify-between text-xs font-medium text-slate-500">
          <span>{pct.toFixed(0)}% of budget used</span>
          {over && <span className="font-semibold text-rose-600">Over budget</span>}
        </div>
        {/* Stacked bar: each category's share, capped visually at 100%. */}
        <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
          {TOOL_ORDER.map((t) => {
            const c = costs[t] || 0
            if (!c || budget <= 0) return null
            const width = (c / Math.max(budget, spent)) * 100
            return (
              <div
                key={t}
                className={`${over ? tone.bar : TINT[TOOLS[t].tint].bar} transition-all duration-500`}
                style={{ width: `${width}%` }}
              />
            )
          })}
        </div>
      </div>

      <ul className="mt-5 space-y-2.5">
        {TOOL_ORDER.map((t) => {
          const meta = TOOLS[t]
          const Icon = meta.icon
          const c = costs[t] || 0
          return (
            <li key={t} className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-slate-600">
                <Icon className={`h-4 w-4 ${TINT[meta.tint].text}`} />
                {meta.label}
              </span>
              <span className={c ? 'font-semibold text-slate-900' : 'text-slate-400'}>
                {c ? money(c) : '—'}
                {c > 0 && budget > 0 && (
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    {((c / budget) * 100).toFixed(0)}%
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>

      {spent > 0 && (
        <div
          className={`mt-5 flex gap-2 rounded-xl p-3 text-xs ${
            over ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          <Lightbulb className="h-4 w-4 shrink-0" />
          {over
            ? `You're ${money(-remaining)} over. Try cheaper options to stay within ${money(budget)}.`
            : `You have ${money(remaining)} left. Room for an upgrade or another activity.`}
        </div>
      )}
    </div>
  )
}

function Metric({ label, value, className = 'text-slate-900' }) {
  return (
    <div className="rounded-xl bg-slate-50 px-2 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-0.5 text-base font-bold ${className}`}>{value}</p>
    </div>
  )
}
