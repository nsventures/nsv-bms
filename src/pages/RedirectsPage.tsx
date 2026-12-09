import { useEffect, useState } from 'react'

import { deleteRedirect, listRedirects } from '../lib/api'
import type { BlogRedirect } from '../lib/types'

/**
 * Every old path that still has to lead somewhere.
 *
 * Rows appear here on their own when a published post's slug changes — the
 * database writes them (see blog_posts_before_write). They are also where the
 * retired WordPress posts get pointed once the blog takes over `/blogs/`.
 */
export function RedirectsPage() {
  const [rows, setRows] = useState<BlogRedirect[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    setLoading(true)
    listRedirects()
      .then(setRows)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const remove = async (fromPath: string) => {
    if (!window.confirm(`Remove the redirect from ${fromPath}? That URL will start 404-ing.`)) return
    try {
      await deleteRedirect(fromPath)
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove')
    }
  }

  return (
    <>
      <h1 className="text-xl font-bold tracking-tight">Redirects</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate">
        Written automatically whenever a published post is renamed, so an address someone has
        already linked to never dies. The site turns each one into a 301 at build time.
      </p>

      {error && <p className="mt-5 text-sm text-danger">{error}</p>}

      <div className="card mt-6 overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate">
            Nothing yet — no published post has been renamed.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] tracking-[0.1em] text-slate uppercase">
                <th className="px-4 py-3 font-semibold">From</th>
                <th className="px-4 py-3 font-semibold">To</th>
                <th className="px-4 py-3 font-semibold">Why</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.from_path} className="border-b border-border/60 last:border-0">
                  <td className="mono px-4 py-3 text-navy">{row.from_path}</td>
                  <td className="mono px-4 py-3 text-slate">{row.to_path}</td>
                  <td className="px-4 py-3 text-slate-light">{row.reason ?? '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      className="cursor-pointer text-xs font-semibold text-danger hover:underline"
                      onClick={() => void remove(row.from_path)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
