import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, MessageSquareText, ShieldCheck, Sparkles, Wand2 } from 'lucide-react'
import { api } from '../api.js'
import { Alert, WorkingOverlay } from '../components/ui.jsx'
import Stepper from '../components/Stepper.jsx'

const EXAMPLES = [
  'A 5-day trip from New York to Paris, June 10–15 2026, $3,000 budget. Museums, food tours and local experiences.',
  'Long weekend from Chicago to Austin, Sept 4–7 2026, $1,500. Live music, BBQ and a day on the lake.',
  'One week from London to Tokyo, Apr 2–9 2027, $6,000. Temples, ramen, day trip to Mount Fuji.',
]

const INTERESTS = ['Museums', 'Food', 'Nightlife', 'Nature', 'Adventure', 'Shopping', 'History', 'Beaches']

const today = () => new Date().toISOString().slice(0, 10)

export default function NewTrip() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('describe')
  const [text, setText] = useState('')
  const [form, setForm] = useState({
    origin: '',
    destination: '',
    depart: '',
    ret: '',
    budget: 3000,
    interests: [],
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const toggleInterest = (i) =>
    setForm((f) => ({
      ...f,
      interests: f.interests.includes(i) ? f.interests.filter((x) => x !== i) : [...f.interests, i],
    }))

  function buildRequest() {
    if (mode === 'describe') {
      if (text.trim().length < 10) return [null, 'Tell us a bit more about your trip (at least a sentence).']
      return [text.trim(), null]
    }
    const { origin, destination, depart, ret, budget, interests } = form
    if (!origin.trim() || !destination.trim() || !depart || !ret)
      return [null, 'Please fill in origin, destination and both dates.']
    if (ret <= depart) return [null, 'The return date must be after the departure date.']
    if (!(budget >= 500 && budget <= 50000)) return [null, 'Budget must be between $500 and $50,000.']
    let req = `Plan a trip from ${origin.trim()} to ${destination.trim()} from ${depart} to ${ret} with a budget of ${budget} USD.`
    if (interests.length) req += ` I'm interested in ${interests.join(', ').toLowerCase()}.`
    return [req, null]
  }

  async function submit(e) {
    e.preventDefault()
    const [req, err] = buildRequest()
    if (err) return setError(err)
    setError(null)
    setBusy(true)
    try {
      const plan = await api.createPlan(req)
      navigate(`/trips/${plan.thread_id}`)
    } catch (ex) {
      setError(ex.message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      {busy && (
        <WorkingOverlay
          title="Drafting your trip plan"
          steps={['Reading your request', 'Splitting the budget', 'Preparing searches for your review']}
        />
      )}

      <Stepper current={0} />

      <div className="mt-10 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/10">
          <Sparkles className="h-3.5 w-3.5" /> AI drafts, you approve
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Where are you headed next?
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-slate-500">
          Describe your trip and the agent drafts a plan with a budget split. Nothing is searched
          until you review and approve it.
        </p>
      </div>

      <form onSubmit={submit} className="card mt-8 overflow-hidden">
        <div className="flex border-b border-slate-200 bg-slate-50/60 p-1.5">
          <Tab active={mode === 'describe'} onClick={() => setMode('describe')} icon={MessageSquareText}>
            Describe it
          </Tab>
          <Tab active={mode === 'form'} onClick={() => setMode('form')} icon={ClipboardList}>
            Fill in details
          </Tab>
        </div>

        <div className="p-5 sm:p-6">
          {mode === 'describe' ? (
            <>
              <label htmlFor="req" className="label">
                Your trip
              </label>
              <textarea
                id="req"
                rows={5}
                className="input resize-none leading-relaxed"
                placeholder="e.g. 5 days from New York to Paris, June 10–15, $3,000. I love museums and food."
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <p className="mt-2 text-xs text-slate-400">
                Include origin, destination, dates, budget and interests for the best plan.
              </p>
              <div className="mt-5">
                <p className="label">Try an example</p>
                <div className="flex flex-col gap-2">
                  {EXAMPLES.map((ex) => (
                    <button
                      type="button"
                      key={ex}
                      onClick={() => setText(ex)}
                      className="rounded-xl border border-dashed border-slate-200 px-3.5 py-2.5 text-left text-sm text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="From">
                <input className="input" placeholder="New York" value={form.origin} onChange={set('origin')} />
              </Field>
              <Field label="To">
                <input className="input" placeholder="Paris" value={form.destination} onChange={set('destination')} />
              </Field>
              <Field label="Departure">
                <input type="date" min={today()} className="input" value={form.depart} onChange={set('depart')} />
              </Field>
              <Field label="Return">
                <input type="date" min={form.depart || today()} className="input" value={form.ret} onChange={set('ret')} />
              </Field>
              <div className="sm:col-span-2">
                <div className="flex items-end justify-between">
                  <span className="label">Budget</span>
                  <span className="mb-1.5 text-sm font-bold text-indigo-600">
                    ${Number(form.budget).toLocaleString()}
                  </span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={20000}
                  step={100}
                  value={Math.min(form.budget, 20000)}
                  onChange={(e) => setForm((f) => ({ ...f, budget: Number(e.target.value) }))}
                  className="w-full accent-indigo-600"
                  aria-label="Budget"
                />
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>$500</span>
                  <span>$20,000</span>
                </div>
              </div>
              <div className="sm:col-span-2">
                <span className="label">Interests</span>
                <div className="flex flex-wrap gap-2">
                  {INTERESTS.map((i) => {
                    const on = form.interests.includes(i)
                    return (
                      <button
                        type="button"
                        key={i}
                        onClick={() => toggleInterest(i)}
                        className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                          on
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {i}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {error && (
            <Alert kind="error" className="mt-5">
              {error}
            </Alert>
          )}
        </div>

        <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-5 py-4 sm:flex-row sm:px-6">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            You'll review every search before it runs.
          </p>
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
            <Wand2 className="h-4 w-4" />
            Generate plan
          </button>
        </div>
      </form>
    </div>
  )
}

function Tab({ active, onClick, icon: Icon, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
        active ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'
      }`}
    >
      <Icon className="h-4 w-4" />
      {children}
    </button>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  )
}
