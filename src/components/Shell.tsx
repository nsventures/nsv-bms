import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

import { signOut } from '../lib/auth'

const NAV = [
  { to: '/posts', label: 'Posts' },
  { to: '/topics', label: 'Topics' },
  { to: '/import', label: 'Import' },
  { to: '/redirects', label: 'Redirects' },
]

export function Shell({ children, email }: { children: ReactNode; email: string | null }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-navy-deep">
        <div className="mx-auto flex max-w-[1400px] items-center gap-6 px-5 py-3">
          <span className="text-sm font-bold tracking-tight text-white">
            NS Ventures <span className="text-cyan">Blog Studio</span>
          </span>

          <nav className="flex items-center gap-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {email && <span className="hidden text-xs text-white/45 sm:inline">{email}</span>}
            <button
              type="button"
              onClick={() => void signOut()}
              className="cursor-pointer rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/70 transition-colors hover:border-cyan hover:text-cyan"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-5 py-7">{children}</main>
    </div>
  )
}
