import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { marked } from 'marked'

import { FaqEditor } from '../components/FaqEditor'
import { ImageUpload } from '../components/ImageUpload'
import { ListEditor } from '../components/ListEditor'
import { SeoPanel } from '../components/SeoPanel'
import { StatusBadge } from '../components/StatusBadge'
import { Steps, type Step } from '../components/Steps'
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
import { auditPost, auditScore, wordCount } from '../lib/seoAudit'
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

/**
 * Five steps rather than one long form.
 *
 * Writing an article and filling in its search metadata are different jobs
 * done at different moments, and a single screen holding both asks the writer
 * to care about canonical URLs while they are still deciding what the piece
 * says. The steps also map onto what the checks panel complains about, so
 * fixing a problem means going to one named place.
 */
const STEPS: Step[] = [
  { id: 'basics', label: 'Basics', hint: 'Title, topic, URL' },
  { id: 'write', label: 'Write', hint: 'The article itself' },
  { id: 'answers', label: 'Answers', hint: 'Takeaways and FAQ' },
  { id: 'look', label: 'Look', hint: 'Hero image' },
  { id: 'publish', label: 'Publish', hint: 'Search and go live' },
]

/** Which step a failing check belongs to, so its dot shows in the right place. */
const STEP_OF_CHECK: Record<string, string> = {
  title: 'basics',
  slug: 'basics',
  topic: 'basics',
  author: 'basics',
  description: 'basics',
  body: 'write',
  headings: 'write',
  links: 'write',
  alt: 'write',
  takeaways: 'answers',
  faq: 'answers',
  hero: 'look',
  noindex: 'publish',
}

export function PostEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isNew = !id

  const [draft, setDraft] = useState<PostDraft>(EMPTY)
  const [saved, setSaved] = useState<BlogPost | null>(null)
  const [topics, setTopics] = useState<BlogTopic[]>([])
  const [authors, setAuthors] = useState<BlogAuthor[]>([])
  const [step, setStep] = useState(0)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(!isNew)
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)

  // Once the author has touched the slug, stop deriving it from the title —
  // otherwise a late headline tweak silently rewrites a considered URL.
  const slugTouched = useRef(false)
  /** So an uploaded image lands where the caret is, not at the end. */
  const bodyRef = useRef<HTMLTextAreaElement>(null)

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
    patch({ title, ...(slugTouched.current ? {} : { slug: slugifyTitle(title) }) })
  }

  const checks = useMemo(() => auditPost(draft), [draft])
  const audit = useMemo(() => auditScore(checks), [checks])

  const issuesByStep = useMemo(() => {
    const map: Record<string, number> = {}
    for (const item of checks) {
      if (item.level !== 'error') continue
      const key = STEP_OF_CHECK[item.id] ?? 'publish'
      map[key] = (map[key] ?? 0) + 1
    }
    return map
  }, [checks])

  const slugChanged = Boolean(saved && saved.status === 'published' && saved.slug !== draft.slug)

  const save = async (status?: PostStatus) => {
    setBusy(true)
    setMessage(null)
    const payload: PostDraft = { ...draft, ...(status ? { status } : {}) }
    try {
      const result = isNew ? await createPost(payload) : await updatePost(id, payload)
      setSaved(result)
      setDraft({ ...result })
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

  const words = wordCount(draft.body_md ?? '')
  const current = STEPS[step]
  const isLast = step === STEPS.length - 1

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
        </div>
      </div>

      {message && (
        <p className={`mt-4 text-sm ${message.tone === 'good' ? 'text-good' : 'text-danger'}`}>
          {message.text}
        </p>
      )}

      <div className="mt-6">
        <Steps steps={STEPS} current={step} onSelect={setStep} issues={issuesByStep} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          <div className="card p-5 sm:p-6">
            {/* ---------------------------------------------------- basics */}
            {current.id === 'basics' && (
              <div className="space-y-5">
                <div>
                  <label className="label" htmlFor="title">What is the article called?</label>
                  <input
                    id="title"
                    className="field text-base font-semibold"
                    value={draft.title ?? ''}
                    onChange={(e) => onTitle(e.target.value)}
                    placeholder="What a locality film has to show a buyer"
                    autoFocus
                  />
                  <p className="mt-1.5 text-xs text-slate">
                    Aim for under 60 characters — that is where Google stops showing it.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="topic">Topic</label>
                    <select
                      id="topic"
                      className="field"
                      value={draft.topic_id ?? ''}
                      onChange={(e) => patch({ topic_id: e.target.value || null })}
                    >
                      <option value="">— choose one —</option>
                      {topics.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                          {topic.group_name} · {topic.name}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-xs text-slate">
                      The footer links this topic to the article.
                    </p>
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

                <div>
                  <label className="label" htmlFor="slug">Web address</label>
                  <div className="flex items-center gap-0">
                    <span className="mono rounded-l-lg border border-r-0 border-border bg-off-white px-3 py-2 text-slate-light">
                      /blogs/
                    </span>
                    <input
                      id="slug"
                      className="field mono rounded-l-none"
                      value={draft.slug ?? ''}
                      onChange={(e) => {
                        slugTouched.current = true
                        patch({ slug: e.target.value })
                      }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-slate">
                    Filled in from the title. Change it before publishing if you are going to —
                    after that it is an address other people may have linked to.
                  </p>
                </div>

                <div>
                  <label className="label" htmlFor="excerpt">
                    One-line summary
                  </label>
                  <textarea
                    id="excerpt"
                    className="field min-h-[4.5rem] resize-y"
                    value={draft.excerpt ?? ''}
                    onChange={(e) => patch({ excerpt: e.target.value })}
                    placeholder="A brochure lists distances. A locality film shows them."
                  />
                  <p className="mt-1.5 text-xs text-slate">
                    Shown on the blog index and used as the search description. 70–158 characters.
                  </p>
                </div>
              </div>
            )}

            {/* ----------------------------------------------------- write */}
            {current.id === 'write' && (
              <div>
                <div className="mb-3 flex items-center gap-3">
                  <p className="label mb-0">The article</p>
                  <span className="text-xs text-slate-light">
                    {words} words{words > 0 && words < 600 ? ' · aim for 600+' : ''}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost ml-auto px-3 py-1 text-xs"
                    onClick={() => setPreview((value) => !value)}
                  >
                    {preview ? 'Edit' : 'Preview'}
                  </button>
                </div>

                {!preview && (
                  <div className="mb-3">
                    <ImageUpload
                      compact
                      folder="body"
                      label="Add an image to the article"
                      onUploaded={(url) => {
                        // Inserted at the caret where there is one, appended
                        // otherwise — nothing already written is overwritten.
                        const area = bodyRef.current
                        const markdown = `\n\n![Describe this image](${url})\n\n`
                        const body = draft.body_md ?? ''
                        if (!area) {
                          patch({ body_md: body + markdown })
                          return
                        }
                        const at = area.selectionStart ?? body.length
                        patch({ body_md: body.slice(0, at) + markdown + body.slice(at) })
                      }}
                    />
                    <p className="mt-1.5 text-xs text-slate">
                      Replace <code className="mono">Describe this image</code> with real alt
                      text — an image without it is a blocking check.
                    </p>
                  </div>
                )}

                {preview ? (
                  <article className="rounded-lg border border-border p-5">
                    <h1 className="text-2xl font-bold text-navy">{draft.title || 'Untitled'}</h1>
                    {draft.excerpt && <p className="mt-2 text-slate">{draft.excerpt}</p>}
                    <div
                      className="prose-nsv mt-6"
                      // Admin-only preview of content this same admin typed.
                      // The published site sanitises when it renders.
                      dangerouslySetInnerHTML={{
                        __html: marked.parse(draft.body_md ?? '', { async: false }) as string,
                      }}
                    />
                  </article>
                ) : (
                  <textarea
                    ref={bodyRef}
                    className="field mono min-h-[32rem] resize-y leading-relaxed"
                    value={draft.body_md ?? ''}
                    onChange={(e) => patch({ body_md: e.target.value })}
                    placeholder={'Open with the question a buyer actually asks.\n\n## A section heading\n\nUse ## for sections and link to [a portfolio page](/vr/telangana).'}
                  />
                )}

                <p className="mt-2 text-xs text-slate">
                  Markdown. <code className="mono">##</code> for sections,
                  <code className="mono"> **bold**</code>, <code className="mono">[text](/link)</code>.
                  Link to at least one portfolio page.
                </p>
              </div>
            )}

            {/* --------------------------------------------------- answers */}
            {current.id === 'answers' && (
              <div className="space-y-7">
                <div>
                  <p className="label mb-0">Key takeaways</p>
                  <p className="mb-3 text-xs text-slate">
                    Three to five flat statements. This is the block ChatGPT and Perplexity lift
                    when they quote the piece, so write them to stand on their own.
                  </p>
                  <ListEditor
                    values={draft.key_takeaways ?? []}
                    onChange={(key_takeaways) => patch({ key_takeaways })}
                    placeholder="A locality film answers the neighbourhood question before a site visit."
                  />
                </div>

                <div>
                  <p className="label mb-0">Questions this answers</p>
                  <p className="mb-3 text-xs text-slate">
                    Published as FAQ structured data. An answer engine matches a question to a
                    question far more readily than to a paragraph that happens to contain it.
                  </p>
                  <FaqEditor value={draft.faq ?? []} onChange={(faq) => patch({ faq })} />
                </div>
              </div>
            )}

            {/* ------------------------------------------------------ look */}
            {current.id === 'look' && (
              <div className="space-y-5">
                <div>
                  <p className="label">Hero image</p>
                  <ImageUpload
                    onUploaded={(url) => patch({ hero_image_url: url })}
                    label="Drop the hero image here, or click to choose one"
                  />
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      id="hero"
                      className="field mono"
                      placeholder="…or paste a URL"
                      value={draft.hero_image_url ?? ''}
                      onChange={(e) => patch({ hero_image_url: e.target.value || null })}
                    />
                    {draft.hero_image_url && (
                      <button
                        type="button"
                        className="btn-ghost shrink-0 px-3"
                        onClick={() => patch({ hero_image_url: null })}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-slate">
                    A branded image already exists for every topic at
                    <code className="mono"> /blog/&lt;topic-slug&gt;.jpg</code> — use that if you
                    have no photograph.
                  </p>
                </div>

                <div>
                  <label className="label" htmlFor="heroalt">Describe the image</label>
                  <input
                    id="heroalt"
                    className="field"
                    placeholder="Aerial view of a residential neighbourhood"
                    value={draft.hero_image_alt ?? ''}
                    onChange={(e) => patch({ hero_image_alt: e.target.value || null })}
                  />
                  <p className="mt-1.5 text-xs text-slate">
                    For readers who cannot see it, and for image search.
                  </p>
                </div>

                {draft.hero_image_url && (
                  <div className="overflow-hidden rounded-lg border border-border">
                    <img
                      src={draft.hero_image_url}
                      alt={draft.hero_image_alt ?? ''}
                      className="w-full"
                    />
                  </div>
                )}

                <div>
                  <label className="label" htmlFor="og">Share card — optional</label>
                  <ImageUpload
                    compact
                    folder="share"
                    onUploaded={(url) => patch({ og_image_url: url })}
                    label="Upload a share card"
                  />
                  <input
                    id="og"
                    className="field mono mt-2"
                    placeholder="/blog/real-estate-locality-films-og.jpg"
                    value={draft.og_image_url ?? ''}
                    onChange={(e) => patch({ og_image_url: e.target.value || null })}
                  />
                  <p className="mt-1.5 text-xs text-slate">
                    1200×630, shown on WhatsApp and LinkedIn. Falls back to the hero.
                  </p>
                </div>
              </div>
            )}

            {/* --------------------------------------------------- publish */}
            {current.id === 'publish' && (
              <div className="space-y-6">
                <div
                  className={`rounded-lg border px-4 py-3 text-sm ${
                    audit.ready
                      ? 'border-good/30 bg-good/5 text-navy'
                      : 'border-danger/30 bg-danger/5 text-navy'
                  }`}
                >
                  {audit.ready ? (
                    <>
                      <strong className="font-semibold">Ready.</strong>{' '}
                      {audit.warnings > 0
                        ? `${audit.warnings} suggestion${audit.warnings === 1 ? '' : 's'} in the checks panel — none of them blocking.`
                        : 'Everything checks out.'}
                    </>
                  ) : (
                    <>
                      <strong className="font-semibold">
                        {audit.errors} thing{audit.errors === 1 ? '' : 's'} to fix first.
                      </strong>{' '}
                      The steps with a red dot are where they are.
                    </>
                  )}
                </div>

                <details className="rounded-lg border border-border p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-navy">
                    Search overrides
                  </summary>
                  <div className="mt-4 space-y-4">
                    <div>
                      <label className="label" htmlFor="seo-title">
                        Title in search results — defaults to the article title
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
                        Description — defaults to the one-line summary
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
                        Canonical — only if this republishes something else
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
                      Keep this article out of search results
                    </label>
                  </div>
                </details>

                <details className="rounded-lg border border-border p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-navy">
                    Publish later
                  </summary>
                  <div className="mt-4">
                    <input
                      type="datetime-local"
                      className="field"
                      value={draft.scheduled_for ? draft.scheduled_for.slice(0, 16) : ''}
                      onChange={(e) =>
                        patch({
                          scheduled_for: e.target.value
                            ? new Date(e.target.value).toISOString()
                            : null,
                          status: e.target.value ? 'scheduled' : draft.status,
                        })
                      }
                    />
                    <p className="mt-2 text-xs text-slate">
                      A scheduled article stays invisible until its time passes — the database
                      hides it, not the site.
                    </p>
                  </div>
                </details>

                {slugChanged && (
                  <p className="rounded-lg border border-warn/30 bg-warn/5 px-4 py-3 text-sm text-navy">
                    <strong className="font-semibold">The address of a live article is changing.</strong>{' '}
                    Saving leaves a redirect from{' '}
                    <code className="mono">{postPath(saved!.locale, saved!.slug)}</code>
                    automatically, so nothing breaks — but the old address stops being the one.
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={busy || !audit.ready}
                    title={audit.ready ? undefined : 'Fix the blocking checks first'}
                    onClick={() => void save('published')}
                  >
                    {saved?.status === 'published' ? 'Update the live article' : 'Publish'}
                  </button>
                  {!isNew && (
                    <button
                      type="button"
                      className="btn-danger ml-auto"
                      disabled={busy}
                      onClick={() => void remove()}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              className="btn-ghost"
              disabled={step === 0}
              onClick={() => setStep((value) => Math.max(0, value - 1))}
            >
              ← Back
            </button>
            {!isLast && (
              <button
                type="button"
                className="btn-primary ml-auto"
                onClick={() => setStep((value) => Math.min(STEPS.length - 1, value + 1))}
              >
                Next: {STEPS[step + 1].label} →
              </button>
            )}
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <SeoPanel post={draft} />
        </aside>
      </div>
    </>
  )
}
