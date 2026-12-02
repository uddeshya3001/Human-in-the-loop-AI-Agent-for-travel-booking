import { NavLink, Outlet } from 'react-router-dom'
import { Compass, Library, Plus } from 'lucide-react'

const navClass = ({ isActive }) =>
  `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/30">
              <Compass className="h-5 w-5" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">
              AI Travel Agent
            </span>
          </NavLink>
          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New trip</span>
            </NavLink>
            <NavLink to="/trips" className={navClass}>
              <Library className="h-4 w-4" />
              <span className="hidden sm:inline">My trips</span>
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200/70 py-6 text-center text-xs text-slate-400">
        AI-drafted plans, approved by you. Search results are sample data.
      </footer>
    </div>
  )
}
