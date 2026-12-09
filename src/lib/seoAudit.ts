import type { BlogPost } from './types'

/**
 * The checks a post has to pass before it is worth publishing.
 *
 * These are the things that are cheap to fix while writing and expensive to
 * fix after a URL is indexed. The editor shows them live; nothing here blocks
 * publishing, because a judgement call by a human beats a rule — but an
 * `error` means the post will measurably underperform, so it is loud.
 *
 * Lengths are in characters, chosen against what Google actually renders:
 * titles truncate around 580px (~60 chars), descriptions around 155-160.
 */
export type AuditLevel = 'error' | 'warning' | 'ok'

export interface AuditItem {
  id: string
  level: AuditLevel
  label: string
  detail: string
}

const TITLE_MIN = 25
const TITLE_MAX = 60
const DESC_MIN = 70
const DESC_MAX = 158
const BODY_MIN_WORDS = 600

export function wordCount(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]/g, ' ')
  return text.split(/\s+/).filter(Boolean).length
}

/** `## ` headings, which are what a long article needs to be scannable. */
export function headings(markdown: string): string[] {
  return [...markdown.matchAll(/^##\s+(.+)$/gm)].map((match) => match[1].trim())
}

function internalLinks(markdown: string): string[] {
  return [...markdown.matchAll(/\]\((\/[^)]*)\)/g)].map((match) => match[1])
}

function imagesMissingAlt(markdown: string): number {
  return [...markdown.matchAll(/!\[([^\]]*)\]\([^)]*\)/g)].filter(
    (match) => !match[1].trim(),
  ).length
}

/** The title that will actually be used, after fallbacks. */
export function effectiveTitle(post: Partial<BlogPost>): string {
  return (post.seo_title || post.title || '').trim()
}

export function effectiveDescription(post: Partial<BlogPost>): string {
  return (post.seo_description || post.excerpt || '').trim()
}

export function auditPost(post: Partial<BlogPost>): AuditItem[] {
  const items: AuditItem[] = []
  const title = effectiveTitle(post)
  const description = effectiveDescription(post)
  const body = post.body_md ?? ''
  const words = wordCount(body)
  const h2s = headings(body)

  const add = (id: string, level: AuditLevel, label: string, detail: string) =>
    items.push({ id, level, label, detail })

  // Title -------------------------------------------------------------------
  if (!title) add('title', 'error', 'Title', 'Missing.')
  else if (title.length > TITLE_MAX)
    add('title', 'warning', 'Title', `${title.length} chars — Google will cut it near ${TITLE_MAX}.`)
  else if (title.length < TITLE_MIN)
    add('title', 'warning', 'Title', `${title.length} chars — short enough to look thin in results.`)
  else add('title', 'ok', 'Title', `${title.length} chars.`)

  // Description -------------------------------------------------------------
  if (!description)
    add('description', 'error', 'Meta description', 'Missing — Google will invent one from the page.')
  else if (description.length > DESC_MAX)
    add('description', 'warning', 'Meta description', `${description.length} chars — truncated near ${DESC_MAX}.`)
  else if (description.length < DESC_MIN)
    add('description', 'warning', 'Meta description', `${description.length} chars — room for more.`)
  else add('description', 'ok', 'Meta description', `${description.length} chars.`)

  // Slug --------------------------------------------------------------------
  const slug = (post.slug ?? '').trim()
  if (!slug) add('slug', 'error', 'Slug', 'Missing.')
  else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    add('slug', 'error', 'Slug', 'Lowercase letters, numbers and single hyphens only.')
  else if (slug.split('-').length > 9)
    add('slug', 'warning', 'Slug', `${slug.split('-').length} words — shorter URLs read better.`)
  else add('slug', 'ok', 'Slug', `/blogs/${slug}`)

  // Body --------------------------------------------------------------------
  if (words === 0) add('body', 'error', 'Body', 'Empty.')
  else if (words < BODY_MIN_WORDS)
    add('body', 'warning', 'Body', `${words} words — under ${BODY_MIN_WORDS} rarely competes.`)
  else add('body', 'ok', 'Body', `${words} words.`)

  if (h2s.length === 0)
    add('headings', 'warning', 'Headings', 'No `##` sections — long prose with no structure.')
  else add('headings', 'ok', 'Headings', `${h2s.length} sections.`)

  // Internal links ----------------------------------------------------------
  const links = internalLinks(body)
  if (links.length === 0)
    add('links', 'warning', 'Internal links', 'None. Link to a related post or a portfolio page.')
  else add('links', 'ok', 'Internal links', `${links.length}.`)

  // Images ------------------------------------------------------------------
  if (!post.hero_image_url) add('hero', 'warning', 'Hero image', 'None — the share card will fall back to the site default.')
  else if (!post.hero_image_alt?.trim())
    add('hero', 'error', 'Hero image', 'No alt text.')
  else add('hero', 'ok', 'Hero image', 'Set, with alt text.')

  const missingAlt = imagesMissingAlt(body)
  if (missingAlt > 0)
    add('alt', 'error', 'Image alt text', `${missingAlt} image${missingAlt > 1 ? 's' : ''} in the body without alt text.`)

  // Answer-engine surface ---------------------------------------------------
  if (!post.key_takeaways?.length)
    add('takeaways', 'warning', 'Key takeaways', 'None — this is the part an AI answer quotes.')
  else add('takeaways', 'ok', 'Key takeaways', `${post.key_takeaways.length}.`)

  if (!post.faq?.length)
    add('faq', 'warning', 'FAQ', 'None — questions and answers are what answer engines match against.')
  else add('faq', 'ok', 'FAQ', `${post.faq.length} question${post.faq.length > 1 ? 's' : ''}.`)

  // Taxonomy ----------------------------------------------------------------
  if (!post.topic_id) add('topic', 'error', 'Topic', 'Unassigned — the footer links to topics, so it would be an orphan.')
  else add('topic', 'ok', 'Topic', 'Assigned.')

  if (!post.author_id) add('author', 'warning', 'Author', 'None — schema.org Article wants a named author.')
  else add('author', 'ok', 'Author', 'Assigned.')

  if (post.noindex) add('noindex', 'warning', 'Indexing', 'Marked noindex — this post will not appear in search.')

  return items
}

export function auditScore(items: AuditItem[]): {
  errors: number
  warnings: number
  passed: number
  ready: boolean
} {
  const errors = items.filter((item) => item.level === 'error').length
  const warnings = items.filter((item) => item.level === 'warning').length
  const passed = items.filter((item) => item.level === 'ok').length
  return { errors, warnings, passed, ready: errors === 0 }
}
