import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { listTopics, topicPostCounts } from '../lib/api'
import type { BlogTopic } from '../lib/types'

/**
 * The topics, grouped the way the footer groups them.
 *
 * Read-only on purpose. These rows mirror the service links in the portfolio's
 * footer (nsvportfolio: src/data/footerLinks.ts) and the two have to agree —
 * a slug edited here and not there is a footer link pointing at nothing.
 * Changing the set is a migration plus a commit, not a click.
 */
export function TopicsPage() {
  const [topics, setTopics] = useState<BlogTopic[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([listTopics(), topicPostCounts()])
      .then(([list, byTopic]) => {
        setTopics(list)
        setCounts(byTopic)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const groups = useMemo(() => {
    const map = new Map<string, BlogTopic[]>()
    for (const topic of topics) {
      map.set(topic.group_name, [...(map.get(topic.group_name) ?? []), topic])
    }
    return [...map.entries()]
  }, [topics])

  const empty = topics.filter((topic) => !counts[topic.id]).length

  return (
    <>
      <h1 className="text-xl font-bold tracking-tight">Topics</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate">
        One per service link in the site footer. Each link stays pointed at the portfolio until
        its article exists, so an empty topic is a footer link not yet earning anything.
      </p>

      {error && <p className="mt-5 text-sm text-danger">{error}</p>}
      {loading ? (
        <p className="mt-8 text-sm text-slate">Loading…</p>
      ) : (
        <>
          {empty > 0 && (
            <p className="mt-5 rounded-lg border border-warn/30 bg-warn/5 px-4 py-3 text-sm text-navy">
              <strong className="font-semibold">{empty} of {topics.length} topics have no
              published article yet.</strong>{' '}
              Those footer links fall back to the portfolio in the meantime.
            </p>
          )}

          <div className="mt-6 space-y-7">
            {groups.map(([group, list]) => (
              <section key={group}>
                <h2 className="text-[11px] font-semibold tracking-[0.12em] text-cyan uppercase">
                  {group}
                </h2>
                <div className="card mt-3 divide-y divide-border/60">
                  {list.map((topic) => {
                    const count = counts[topic.id] ?? 0
                    return (
                      <div key={topic.id} className="flex items-start gap-4 p-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-navy">{topic.name}</p>
                          <p className="mono mt-0.5 text-slate-light">/blogs/{topic.slug}</p>
                          {topic.description && (
                            <p className="mt-1.5 text-[13px] leading-relaxed text-slate">
                              {topic.description}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          <span
                            className={`text-sm font-semibold ${count ? 'text-good' : 'text-slate-light'}`}
                          >
                            {count || 'none'}
                          </span>
                          <p className="text-[11px] text-slate-light">
                            {count === 1 ? 'article' : 'articles'}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>

          <p className="mt-8 text-sm text-slate">
            Ready to fill one in? <Link className="font-semibold text-cyan hover:underline" to="/posts/new">Write a post</Link>.
          </p>
        </>
      )}
    </>
  )
}
