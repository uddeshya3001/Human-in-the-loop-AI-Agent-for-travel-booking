import { ArrowRight, CalendarDays, Moon, Wallet } from 'lucide-react'
import { formatDate, money, nightsBetween } from '../helpers/format.js'
import { StatusBadge } from './ui.jsx'

export default function TripHeader({ plan, status }) {
  const nights = nightsBetween(plan.depart_date, plan.return_date)
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-500 p-6 text-white shadow-xl shadow-indigo-500/20 sm:p-8">
      <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-violet-300/20 blur-2xl" />

      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-100">Trip plan</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{plan.trip_title}</h1>
        </div>
        {status && (
          <div className="rounded-full bg-white/95">
            <StatusBadge status={status} />
          </div>
        )}
      </div>

      <div className="relative mt-5 flex items-center gap-3 text-lg font-semibold sm:text-xl">
        <span>{plan.origin}</span>
        <ArrowRight className="h-5 w-5 text-indigo-200" />
        <span>{plan.destination}</span>
      </div>

      <dl className="relative mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat icon={CalendarDays} label="Dates">
          {formatDate(plan.depart_date, { month: 'short', day: 'numeric' })} –{' '}
          {formatDate(plan.return_date)}
        </Stat>
        <Stat icon={Moon} label="Length">
          {nights != null ? `${nights} night${nights === 1 ? '' : 's'}` : '—'}
        </Stat>
        <Stat icon={Wallet} label="Budget">
          {money(plan.budget_usd)}
        </Stat>
      </dl>
    </section>
  )
}

function Stat({ icon: Icon, label, children }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-inset ring-white/15">
      <Icon className="h-5 w-5 text-indigo-100" />
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wider text-indigo-100">{label}</dt>
        <dd className="text-sm font-semibold">{children}</dd>
      </div>
    </div>
  )
}
