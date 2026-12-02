import { Check, Clock, MapPin, Star } from 'lucide-react'
import { money, TINT, TOOLS } from '../helpers/format.js'

function Stars({ rating }) {
  if (rating == null) return null
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
      {Number(rating).toFixed(1)}
    </span>
  )
}

function Chips({ items }) {
  if (!items?.length) return null
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {items.map((x) => (
        <span key={x} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {x}
        </span>
      ))}
    </div>
  )
}

function Body({ tool, o }) {
  switch (tool) {
    case 'search_flights':
      return (
        <>
          <Title>{o.airline}</Title>
          <p className="text-sm text-slate-600">{o.route}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {o.duration}
            </span>
            <span
              className={`rounded-md px-1.5 py-0.5 font-semibold ${
                o.stops === 'Direct' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {o.stops}
            </span>
            <span>
              {o.departure} → {o.return}
            </span>
          </p>
        </>
      )
    case 'search_hotels':
      return (
        <>
          <Title extra={<Stars rating={o.rating} />}>{o.name}</Title>
          <p className="inline-flex items-center gap-1 text-sm text-slate-600">
            <MapPin className="h-3.5 w-3.5" />
            {o.location}
          </p>
          <p className="mt-1 text-xs text-slate-500">{money(o.nightly_usd)} / night</p>
          <Chips items={o.amenities} />
        </>
      )
    case 'search_cars':
      return (
        <>
          <Title>{o.company}</Title>
          <p className="text-sm text-slate-600">
            {o.car_type} · {o.model}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
            <MapPin className="h-3.5 w-3.5" />
            {o.pickup_location} · {money(o.daily_usd)} / day
          </p>
          <Chips items={o.features} />
        </>
      )
    case 'search_activities':
      return (
        <>
          <Title extra={<Stars rating={o.rating} />}>{o.name}</Title>
          <p className="text-sm text-slate-600">{o.description}</p>
          <p className="mt-2 flex items-center gap-3 text-xs text-slate-500">
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">{o.category}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {o.duration_hours} h
            </span>
          </p>
        </>
      )
    default:
      return <pre className="text-xs">{JSON.stringify(o, null, 2)}</pre>
  }
}

function Title({ children, extra }) {
  return (
    <div className="flex items-center gap-2">
      <h4 className="font-semibold text-slate-900">{children}</h4>
      {extra}
    </div>
  )
}

export default function OptionCard({ tool, option, selected, onToggle, badge }) {
  const meta = TOOLS[tool]
  const tint = TINT[meta.tint]
  const Icon = meta.icon
  const cost = option[meta.cost] ?? 0

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={`group relative flex w-full gap-4 rounded-2xl border bg-white p-4 text-left transition sm:p-5 ${
        selected
          ? `${tint.border} shadow-md ring-1 ${tint.ring}`
          : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md'
      }`}
    >
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tint.bg} ${tint.text}`}>
        <Icon className="h-5 w-5" />
      </span>

      <div className="min-w-0 flex-1">
        {badge && (
          <span className="mb-1 inline-block rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
            {badge}
          </span>
        )}
        <Body tool={tool} o={option} />
      </div>

      <div className="flex shrink-0 flex-col items-end justify-between gap-3">
        <div className="text-right">
          <p className="text-lg font-bold text-slate-900">{money(cost)}</p>
          {meta.cost === 'total_usd' && <p className="text-[11px] text-slate-400">total</p>}
        </div>
        <span
          className={`grid h-6 w-6 place-items-center border-2 transition ${meta.multi ? 'rounded-md' : 'rounded-full'} ${
            selected ? `${tint.bar} border-transparent text-white` : 'border-slate-300 text-transparent group-hover:border-slate-400'
          }`}
        >
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
      </div>
    </button>
  )
}
