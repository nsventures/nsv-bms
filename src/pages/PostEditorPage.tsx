import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { marked } from 'marked'

import { FaqEditor } from '../components/FaqEditor'
import { ListEditor } from '../components/ListEditor'
import { SeoPanel } from '../components/SeoPanel'
import { StatusBadge } from '../components/StatusBadge'
import {
  createPost,
  deletePost,
  getPost,
  listAuthors,
  listTopics,
  triggerDeploy,
  updatePost,
  type PostDraft,
} from '../lib/api'
import { auditPost, auditScore } from '../lib/seoAudit'
import { postPath, slugifyTitle } from '../lib/slug'
import type { BlogAuthor, BlogPost, BlogTopic, PostStatus } from '../lib/types'

const EMPTY: PostDraft = {
  slug: '',
  locale: 'en',
  title: '',
  excerpt: '',
  body_md: '',
  key_takeaways: [],
  faq: [],
  noindex: false,
  status: 'draft',
}

type Tab = 'write' | 'preview' | 'meta'

export function PostEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isNew = !id

  const [draft, setDraft] = useState<PostDraft>(EMPTY)
  const [saved, setSaved] = useState<BlogPost | null>(null)
  const [topics, setTopics] = useState<BlogTopic[]>([])
  const [authors, setAuthors] = useState<BlogAuthor[]>([])
  const [tab, setTab] = useState<Tab>('write')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(!isNew)
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)

  // Once the author has touched the slug, stop deriving it from the title —
  // otherwise a late headline tweak silently rewrites a considered URL.
  const slugTouched = useRef(false)

  useEffect(() => {
    listTopics().then(setTopics).catch(() => setTopics([]))
    listAuthors().then(setAuthors).catch(() => setAuthors([]))
  }, [])

  useEffect(() => {
    if (isNew) return
    setLoading(true)
    getPost(id)
      .then((post) => {
        setSaved(post)
        slugTouched.current = true
        const { topic: _t, author: _a, ...rest } = post
        setDraft(rest)
      })
      .catch((err) => setMessage({ tone: 'bad', text: err.message }))
      .finally(() => setLoading(false))
  }, [id, isNew])

  const patch = useCallback((next: Partial<PostDraft>) => {
    setDraft((prev) => ({ ...prev, ...next }))
    setMessage(null)
  }, [])

  const onTitle = (title: string) => {
    patch({
      title,
      ...(slugTouched.current ? {} : { slug: slugifyTitle(title) }),
    })
  }

  const audit = useMemo(() => auditScore(auditPost(draft)), [draft])

  const slugChanged = Boolean(
    saved && saved.status === 'published' && saved.slug !== draft.slug,
  )

  const save = async (status?: PostStatus) => {
    setBusy(true)
    setMessage(null)
    const payload: PostDraft = { ...draft, ...(status ? { status } : {}) }
    try {
      const result = isNew ? await createPost(payload) : await updatePost(id, payload)
      setSaved(result)
      const { ...rest } = result
      setDraft(rest)
      if (isNew) navigate(`/posts/${result.id}`, { replace: true })

      let text = status === 'published' ? 'Published.' : 'Saved.'
      // A published post only reaches the site on the next build, because the
      // blog is prerendered rather than fetched in the browser.
      if (status === 'published' || result.status === 'published') {
        const deploy = await triggerDeploy()
        text += ` ${deploy.message}`
      }
      setMessage({ tone: 'good', text })
    } catch (err) {
      setMessage({ tone: 'bad', text: err instanceof Error ? err.message : 'Save failed' })
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!id) return
    if (!window.confirm('Delete this post? This cannot be undone.')) return
    setBusy(true)
    try {
      await deletePost(id)
      navigate('/posts', { replace: true })
    } catch (err) {
      setMessage({ tone: 'bad', text: err instanceof Error ? err.message : 'Delete failed' })
      setBusy(false)
    }
  }

  if (loading) return <p className="py-16 text-center text-sm text-slate">Loading…</p>

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-ghost" onClick={() => navigate('/posts')}>
          ← Posts
        </button>
        {saved && <StatusBadge status={saved.status} />}
        <span className="mono text-slate-light">
          {postPath(draft.locale ?? 'en', draft.slug ?? '')}
        </span>

        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save draft'}
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !audit.ready}
            title={audit.ready ? undefined : 'Fix the errors in the checks panel first'}
            onClick={() => void save('published')}
          >
            {saved?.status === 'published' ? 'Update live post' : 'Publish'}
          </button>
        </div>
      </div>

      {message && (
        <p className={`mt-4 text-sm ${message.tone === 'good' ? 'text-good' : 'text-danger'}`}>
          {message.text}
        </p>
      )}

      {slugChanged && (
        <p className="mt-4 rounded-lg border border-warn/30 bg-warn/5 px-4 py-3 text-sm text-navy">
          <strong className="font-semibold">The slug of a live post is changing.</strong>{' '}
          Saving leaves a 301 from{' '}
          <code className="mono">{postPath(saved!.locale, saved!.slug)}</code> automatically, so
          nothing breaks — but the old URL stops being the address.
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <div className="mb-4 flex gap-1">
            {(['write', 'preview', 'meta'] as Tab[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                  tab === value ? 'bg-navy text-white' : 'text-slate hover:text-navy'
                }`}
              >
                {value}
              </button>
            ))}
          </div>

          {tab === 'write' && (
            <div className="card space-y-4 p-5">
              <div>
                <label className="label" htmlFor="title">Title</label>
                <input
                  id="title"
                  className="field text-base font-semibold"
                  value={draft.title ?? ''}
                  onChange={(e) => onTitle(e.target.value)}
                  placeholder="What a locality film has to show a buyer"
                />
              </div>

              <div>
                <label className="label" htmlFor="slug">Slug</label>
                <input
                  id="slug"
                  className="field mono"
                  value={draft.slug ?? ''}
                  onChange={(e) => {
                    slugTouched.current = true
                    patch({ slug: e.target.value })
                  }}
                />
              </div>

              <div>
                <label className="label" htmlFor="excerpt">
                  Excerpt — also the default meta description
                </label>
                <textarea
                  id="excerpt"
                  className="field min-h-[4rem] resize-y"
                  value={draft.excerpt ?? ''}
                  onChange={(e) => patch({ excerpt: e.target.value })}
                />
              </div>

              <div>
                <label className="label" htmlFor="body">Body — Markdown</label>
                <textarea
                  id="body"
                  className="field mono min-h-[28rem] resize-y leading-relaxed"
                  value={draft.body_md ?? ''}
                  onChange={(e) => patch({ body_md: e.target.value })}
                  placeholder={'## The question a buyer actually asks\n\nWrite here. Use `##` for sections and link to [a portfolio page](/vr/telangana).'}
                />
              </div>
            </div>
          )}

          {tab === 'preview' && (
            <article className="card p-7">
              <h1 className="text-3xl font-bold tracking-tight text-navy">
                {draft.title || 'Untitled post'}
              </h1>
              {draft.excerpt && <p className="mt-3 text-lg text-slate">{draft.excerpt}</p>}
              <div
                className="prose-nsv mt-7"
                // Admin-only preview of content this same admin typed. The
                // published site renders Markdown server-side with sanitising.
                dangerouslySetInnerHTML={{
                  __html: marked.parse(draft.body_md ?? '', { async: false }) as string,
                }}
              />
            </article>
          )}

          {tab === 'meta' && (
            <div className="space-y-4">
              <div className="card space-y-4 p-5">
                <p className="label mb-0">Classification</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="topic">Topic</label>
                    <select
                      id="topic"
                      className="field"
                      value={draft.topic_id ?? ''}
                      onChange={(e) => patch({ topic_id: e.target.value || null })}
                    >
                      <option value="">— none —</option>
                      {topics.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                          {topic.group_name} · {topic.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label" htmlFor="author">Author</label>
                    <select
                      id="author"
                      className="field"
                      value={draft.author_id ?? ''}
                      onChange={(e) => patch({ author_id: e.target.value || null })}
                    >
                      <option value="">— none —</option>
                      {authors.map((author) => (
                        <option key={author.id} value={author.id}>{author.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="card space-y-4 p-5">
                <p className="label mb-0">Hero image</p>
                <input
                  className="field"
                  placeholder="https://…"
                  value={draft.hero_image_url ?? ''}
                  onChange={(e) => patch({ hero_image_url: e.target.value || null })}
                />
                <input
                  className="field"
                  placeholder="Alt text — describe it for someone who cannot see it"
                  value={draft.hero_image_alt ?? ''}
                  onChange={(e) => patch({ hero_image_alt: e.target.value || null })}
                />
              </div>

              <div className="card space-y-4 p-5">
                <div>
                  <p className="label mb-0">Key takeaways</p>
                  <p className="mb-3 text-xs text-slate">
                    Three to five flat statements. This is the part an AI answer lifts.
                  </p>
                  <ListEditor
                    values={draft.key_takeaways ?? []}
                    onChange={(key_takeaways) => patch({ key_takeaways })}
                    placeholder="A locality film answers the neighbourhood question before a site visit."
                  />
                </div>
              </div>

              <div className="card space-y-3 p-5">
                <div>
                  <p className="label mb-0">FAQ</p>
                  <p className="mb-3 text-xs text-slate">
                    Published as FAQPage schema. Answer engines match a question to a question.
                  </p>
                  <FaqEditor value={draft.faq ?? []} onChange={(faq) => patch({ faq })} />
                </div>
              </div>

              <div className="card space-y-4 p-5">
                <p className="label mb-0">Search overrides</p>
                <div>
                  <label className="label" htmlFor="seo-title">
                    SEO title — defaults to the post title
                  </label>
                  <input
                    id="seo-title"
                    className="field"
                    value={draft.seo_title ?? ''}
                    onChange={(e) => patch({ seo_title: e.target.value || null })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="seo-desc">
                    Meta description — defaults to the excerpt
                  </label>
                  <textarea
                    id="seo-desc"
                    className="field min-h-[4rem] resize-y"
                    value={draft.seo_description ?? ''}
                    onChange={(e) => patch({ seo_description: e.target.value || null })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="canonical">
                    Canonical override — only when this republishes something else
                  </label>
                  <input
                    id="canonical"
                    className="field mono"
                    placeholder="https://…"
                    value={draft.canonical_url ?? ''}
                    onChange={(e) => patch({ canonical_url: e.target.value || null })}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-navy">
                  <input
                    type="checkbox"
                    checked={draft.noindex ?? false}
                    onChange={(e) => patch({ noindex: e.target.checked })}
                  />
                  Keep this post out of search results
                </label>
              </div>

              <div className="card space-y-4 p-5">
                <p className="label mb-0">Schedule</p>
                <input
                  type="datetime-local"
                  className="field"
                  value={draft.scheduled_for ? draft.scheduled_for.slice(0, 16) : ''}
                  onChange={(e) =>
                    patch({
                      scheduled_for: e.target.value ? new Date(e.target.value).toISOString() : null,
                      status: e.target.value ? 'scheduled' : draft.status,
                    })
                  }
                />
                <p className="text-xs text-slate">
                  A scheduled post stays invisible until its time passes — the database hides it,
                  not the site.
                </p>
              </div>

              {!isNew && (
                <div className="card p-5">
                  <button type="button" className="btn-danger" disabled={busy} onClick={() => void remove()}>
                    Delete post
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <SeoPanel post={draft} />
        </aside>
      </div>
    </>
  )
}
