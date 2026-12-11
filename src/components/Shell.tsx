import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

import { signOut } from '../lib/auth'
import { PUBLIC_SITE_URL } from '../lib/supabase'

const NAV = [
  { to: '/posts', label: 'Posts' },
  { to: '/topics', label: 'Topics' },
  { to: '/import', label: 'Import' },
  { to: '/redirects', label: 'Redirects' },
  { to: '/portfolio', label: 'Portfolio' },
]

export function Shell({ children, email }: { children: ReactNode; email: string | null }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-navy-deep/95 backdrop-blur-md">
        {/* The same cyan wash the public site uses, so the tool feels like
            part of the brand rather than a generic admin panel. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_12rem_at_10%_-4rem,rgba(41,171,226,0.22),transparent_70%)]"
        />
        <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <span className="flex items-center gap-3">
            {/* The real wordmark, white version — the bar is always dark. */}
            <img src="/logo.png" alt="NS Ventures" width={500} height={123} className="h-7 w-auto" />
            <span className="hidden border-l border-white/15 pl-3 text-[11px] font-semibold tracking-[0.14em] text-cyan uppercase sm:block">
              Blog Studio
            </span>
          </span>

          <nav className="flex items-center gap-0.5" aria-label="Sections">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-white/10 text-white'
                      : 'text-white/55 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2.5">
            <a
              href={`${PUBLIC_SITE_URL}/blogs`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white/55 transition-colors hover:text-cyan sm:inline"
            >
              View blog ↗
            </a>
            {email && (
              <span className="hidden text-xs text-white/40 md:inline" title={email}>
                {email}
              </span>
            )}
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

      <main className="mx-auto max-w-[1400px] px-5 py-8">{children}</main>
    </div>
  )
}
