import { BedDouble, Car, Plane, Ticket } from 'lucide-react'

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export const money = (n) => usd.format(Number(n) || 0)

// Parse YYYY-MM-DD as a local date (new Date('2026-06-10') would be UTC midnight).
export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '')
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null
}

export function formatDate(s, opts = { month: 'short', day: 'numeric', year: 'numeric' }) {
  const d = parseDate(s)
  return d ? d.toLocaleDateString('en-US', opts) : s || '—'
}

export function nightsBetween(a, b) {
  const d1 = parseDate(a)
  const d2 = parseDate(b)
  if (!d1 || !d2) return null
  return Math.max(0, Math.round((d2 - d1) / 86_400_000))
}

export function timeAgo(iso) {
  if (!iso) return ''
  const then = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`)
  const secs = Math.round((Date.now() - then) / 1000)
  if (secs < 60) return 'just now'
  const mins = Math.round(secs / 60)
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} h ago`
  return then.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export const humanize = (key) =>
  key.replace(/_usd$/, '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

// One entry per tool. `cost` is the field that counts toward the budget,
// matching COST_FIELD in api/main.py.
export const TOOLS = {
  search_flights: {
    key: 'flight',
    label: 'Flights',
    singular: 'Flight',
    icon: Plane,
    cost: 'price_usd',
    multi: false,
    tint: 'sky',
  },
  search_hotels: {
    key: 'hotel',
    label: 'Hotels',
    singular: 'Hotel',
    icon: BedDouble,
    cost: 'total_usd',
    multi: false,
    tint: 'violet',
  },
  search_cars: {
    key: 'car',
    label: 'Car rentals',
    singular: 'Car rental',
    icon: Car,
    cost: 'total_usd',
    multi: false,
    tint: 'amber',
  },
  search_activities: {
    key: 'activities',
    label: 'Activities',
    singular: 'Activity',
    icon: Ticket,
    cost: 'price_usd',
    multi: true,
    tint: 'emerald',
  },
}

export const TOOL_ORDER = Object.keys(TOOLS)

// Static class names so Tailwind can see them.
export const TINT = {
  sky: { bg: 'bg-sky-50', text: 'text-sky-600', ring: 'ring-sky-500', bar: 'bg-sky-500', border: 'border-sky-500' },
  violet: { bg: 'bg-violet-50', text: 'text-violet-600', ring: 'ring-violet-500', bar: 'bg-violet-500', border: 'border-violet-500' },
  amber: { bg: 'bg-amber-50', text: 'text-amber-600', ring: 'ring-amber-500', bar: 'bg-amber-500', border: 'border-amber-500' },
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', ring: 'ring-emerald-500', bar: 'bg-emerald-500', border: 'border-emerald-500' },
}
