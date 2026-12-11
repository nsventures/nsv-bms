import type { ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'

import { BulkImportStatusBar } from './BulkImportStatusBar'
import { cn } from '../../lib/utils'

const navItems = [
  { to: '/portfolio', label: 'Dashboard', end: true },
  {
    to: '/portfolio/tours',
    label: 'Portfolio',
    // Editing a tour counts as being in Portfolio; adding one does not, or
    // both tabs light up at once.
    isActive: (path: string) =>
      path === '/portfolio/tours' ||
      (path.startsWith('/portfolio/tours/') && path !== '/portfolio/tours/new'),
  },
  { to: '/portfolio/tours/new', label: 'Add tour/video', end: true },
  { to: '/portfolio/cities', label: 'Cities', end: true },
  { to: '/portfolio/bulk-upload', label: 'Bulk upload', end: true },
  { to: '/portfolio/settings', label: 'Settings', end: true },
] as const

/**
 * The portfolio section's own navigation, and nothing else.
 *
 * On the public site this was a whole second application: full-height dark
 * sidebar, its own wordmark, its own sign-out. Inside the Studio that was two
 * of everything -- two logos, two sign-outs, two chromes -- and the Studio's
 * centred container clipped the wide tables on the right.
 *
 * So it is a row of tabs under the Studio's header now. The Studio owns the
 * frame; this owns only where you go next, which also leaves the tables the
 * full width they need.
 */
export function AdminLayout() {
  const path = useLocation().pathname.replace(/\/$/, '') || '/'

  return (
    <div>
      <nav
        className="mb-8 flex flex-wrap items-center gap-1 border-b border-border pb-3"
        aria-label="Portfolio sections"
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={'end' in item ? item.end : undefined}
            className={({ isActive }) =>
              cn(
                'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                ('isActive' in item ? item.isActive(path) : isActive)
                  ? 'bg-navy text-white'
                  : 'text-slate hover:bg-navy/5 hover:text-navy',
              )
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
      <BulkImportStatusBar />
    </div>
  )
}

export function AdminPageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="mb-8 flex flex-wrap items-end justify-between gap-4"
    >
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy">{title}</h1>
        {subtitle && <p className="mt-2 text-slate text-sm sm:text-base">{subtitle}</p>}
      </div>
      {action}
    </motion.div>
  )
}

export function AdminCard({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-2xl bg-white border border-border shadow-sm shadow-navy/5 overflow-hidden',
        className,
      )}
    >
      {children}
    </div>
  )
}
