import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { StatusBadge } from '../components/StatusBadge'
import { listPosts, listTopics } from '../lib/api'
import { postPath } from '../lib/slug'
import { PUBLIC_SITE_URL } from '../lib/supabase'
import type { BlogPostWithRelations, BlogTopic, PostStatus } from '../lib/types'

const STATUSES: Array<PostStatus | 'all'> = ['all', 'draft', 'scheduled', 'published', 'archived']

export function PostsPage() {
  const [posts, setPosts] = useState<BlogPostWithRelations[]>([])
  const [topics, setTopics] = useState<BlogTopic[]>([])
  const [status, setStatus] = useState<PostStatus | 'all'>('all')
  const [topicId, setTopicId] = useState<string | 'all'>('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setPosts(await listPosts({ status, topicId, search }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load posts')
    } finally {
      setLoading(false)
    }
  }, [status, topicId, search])

  useEffect(() => {
    listTopics().then(setTopics).catch(() => setTopics([]))
  }, [])

  // Debounced so typing in the search box is not one request per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), search ? 250 : 0)
    return () => window.clearTimeout(timer)
  }, [load, search])

  const counts = useMemo(() => {
    const byStatus: Record<string, number> = {}
    for (const post of posts) byStatus[post.status] = (byStatus[post.status] ?? 0) + 1
    return byStatus
  }, [posts])

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold tracking-tight">Posts</h1>
        {!loading && (
          <span className="text-sm text-slate-light">
            {posts.length} shown
            {counts.draft ? ` · ${counts.draft} draft` : ''}
            {counts.published ? ` · ${counts.published} live` : ''}
          </span>
        )}
        <Link to="/posts/new" className="btn-primary ml-auto">
          New post
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <input
          className="field max-w-xs"
          placeholder="Search title, slug or excerpt…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="field max-w-[11rem]"
          value={status}
          onChange={(e) => setStatus(e.target.value as PostStatus | 'all')}
        >
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {value === 'all' ? 'All statuses' : value}
            </option>
          ))}
        </select>
        <select
          className="field max-w-[16rem]"
          value={topicId}
          onChange={(e) => setTopicId(e.target.value)}
        >
          <option value="all">All topics</option>
          {topics.map((topic) => (
            <option key={topic.id} value={topic.id}>
              {topic.name}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="mt-5 text-sm text-danger">{error}</p>}

      <div className="card mt-5 overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate">Loading…</p>
        ) : posts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-navy">No posts yet</p>
            <p className="mt-1 text-sm text-slate">
              Every topic in the footer is waiting for one.
            </p>
            <Link to="/posts/new" className="btn-primary mt-5">
              Write the first
            </Link>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-[11px] tracking-[0.1em] text-slate uppercase">
                <th className="px-4 py-3 font-semibold">Title</th>
                <th className="px-4 py-3 font-semibold">Topic</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {posts.map((post) => (
                <tr key={post.id} className="border-b border-border/60 last:border-0 hover:bg-off-white">
                  <td className="px-4 py-3">
                    <Link to={`/posts/${post.id}`} className="font-semibold text-navy hover:text-cyan">
                      {post.title || <span className="text-slate-light">Untitled</span>}
                    </Link>
                    <span className="mono mt-0.5 block text-slate-light">
                      {postPath(post.locale, post.slug)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate">
                    {post.topic?.name ?? <span className="text-danger">Unassigned</span>}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={post.status} /></td>
                  <td className="px-4 py-3 text-slate-light">
                    {new Date(post.updated_at).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'short', year: 'numeric',
                    })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {post.status === 'published' && (
                      <a
                        href={`${PUBLIC_SITE_URL}${postPath(post.locale, post.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-cyan hover:underline"
                      >
                        View ↗
                      </a>
                    )}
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
