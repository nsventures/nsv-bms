import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

import { signOut } from '../lib/auth'
import { PUBLIC_SITE_URL } from '../lib/supabase'

const NAV = [
  { to: '/posts', label: 'Posts' },
  { to: '/topics', label: 'Topics' },
  { to: '/import', label: 'Import' },
  { to: '/redirects', label: 'Redirects' },
]

/** The NS Ventures mark, drawn rather than loaded — one request fewer. */
function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden>
      <rect width="32" height="32" rx="7" fill="#29abe2" fillOpacity="0.14" />
      <path d="M16 6L26 11.5V20.5L16 26L6 20.5V11.5L16 6Z" stroke="#29abe2" strokeWidth="1.6" fill="none" />
      <path d="M16 10L22 13.25V18.75L16 22L10 18.75V13.25L16 10Z" fill="#29abe2" fillOpacity="0.55" />
    </svg>
  )
}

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
          <span className="flex items-center gap-2.5">
            <Mark />
            <span className="text-sm leading-tight font-bold tracking-tight text-white">
              NS Ventures
              <span className="block text-[11px] font-semibold tracking-[0.14em] text-cyan uppercase">
                Blog Studio
              </span>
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
