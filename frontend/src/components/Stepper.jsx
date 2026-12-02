import { Check } from 'lucide-react'

const STEPS = ['Describe', 'Review & approve', 'Choose options']

export default function Stepper({ current }) {
  return (
    <ol className="flex items-center gap-2 text-sm">
      {STEPS.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <li key={label} className="flex flex-1 items-center gap-2 last:flex-none">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold transition ${
                done
                  ? 'bg-indigo-600 text-white'
                  : active
                    ? 'bg-white text-indigo-600 ring-2 ring-indigo-600'
                    : 'bg-white text-slate-400 ring-1 ring-slate-300'
              }`}
            >
              {done ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span
              className={`whitespace-nowrap font-medium ${
                active ? 'text-slate-900' : done ? 'text-slate-600' : 'text-slate-400'
              } ${active ? '' : 'hidden sm:inline'}`}
            >
              {label}
            </span>
            {i < STEPS.length - 1 && (
              <span className={`h-px flex-1 ${done ? 'bg-indigo-600' : 'bg-slate-200'}`} />
            )}
          </li>
        )
      })}
    </ol>
  )
}
