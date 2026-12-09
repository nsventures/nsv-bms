import { createPost, listAuthors, listTopics, updatePost, type PostDraft } from './api'
import { getSupabase } from './supabase'
import { auditPost, auditScore } from './seoAudit'
import { slugify } from './slug'
import type { FaqPair } from './types'

/**
 * Bringing a batch of written articles into the Studio.
 *
 * Articles drafted outside the app — by Claude, or by anyone writing in
 * Markdown — come in through here rather than through SQL. That matters for
 * more than tidiness: this path goes through `createPost`, which means RLS as
 * the signed-in admin, the same triggers, and the same pre-publish audit every
 * hand-written post gets. A direct database insert skips all three, and the
 * first you would know about a thin or mis-slugged article is in Search
 * Console.
 *
 * Everything lands as a draft. Publishing stays a human decision.
 */

export interface ImportArticle {
  /** Omitted means derive it from the title. */
  slug?: string
  title: string
  excerpt?: string
  body_md: string
  /** Topic slug, as seeded. */
  topic: string
  /** Author slug. Defaults to the one marked on the batch. */
  author?: string
  key_takeaways?: string[]
  faq?: FaqPair[]
  seo_title?: string
  seo_description?: string
  hero_image_url?: string
  hero_image_alt?: string
  /** 1200x630. Falls back to the hero, then the site default. */
  og_image_url?: string
}

export interface ImportRow {
  article: ImportArticle
  slug: string
  /** An existing post with this slug — import updates rather than duplicates. */
  existingId: string | null
  topicId: string | null
  authorId: string | null
  errors: string[]
  warnings: string[]
}

export interface ImportPlan {
  rows: ImportRow[]
  creatable: number
  updatable: number
  blocked: number
}

/** Parses pasted JSON into articles, with the shape checked rather than assumed. */
export function parseBatch(input: string): { articles: ImportArticle[]; error: string | null } {
  let data: unknown
  try {
    data = JSON.parse(input)
  } catch (error) {
    return { articles: [], error: error instanceof Error ? error.message : 'Invalid JSON' }
  }

  const list = Array.isArray(data) ? data : (data as { articles?: unknown }).articles
  if (!Array.isArray(list)) {
    return { articles: [], error: 'Expected an array of articles, or { "articles": [...] }.' }
  }

  const articles: ImportArticle[] = []
  for (const [index, raw] of list.entries()) {
    const item = raw as Partial<ImportArticle>
    if (!item || typeof item !== 'object') {
      return { articles: [], error: `Item ${index + 1} is not an object.` }
    }
    if (typeof item.title !== 'string' || !item.title.trim()) {
      return { articles: [], error: `Item ${index + 1} has no title.` }
    }
    if (typeof item.body_md !== 'string' || !item.body_md.trim()) {
      return { articles: [], error: `"${item.title}" has no body_md.` }
    }
    if (typeof item.topic !== 'string' || !item.topic.trim()) {
      return { articles: [], error: `"${item.title}" has no topic slug.` }
    }
    articles.push(item as ImportArticle)
  }

  return { articles, error: null }
}

/**
 * Works out what the batch would do, without doing it.
 *
 * Resolves topic and author slugs to ids, finds posts that already exist at
 * the same slug, and runs the full pre-publish audit over each article so the
 * problems are visible before anything is written.
 */
export async function planImport(articles: ImportArticle[]): Promise<ImportPlan> {
  const [topics, authors] = await Promise.all([listTopics(), listAuthors()])
  const topicBySlug = new Map(topics.map((topic) => [topic.slug, topic.id]))
  const authorBySlug = new Map(authors.map((author) => [author.slug, author.id]))

  const slugs = articles.map((article) => article.slug?.trim() || slugify(article.title))
  const { data: existing } = await getSupabase()
    .from('blog_posts')
    .select('id, slug')
    .in('slug', slugs.length ? slugs : ['__none__'])

  const existingBySlug = new Map(
    ((existing ?? []) as Array<{ id: string; slug: string }>).map((row) => [row.slug, row.id]),
  )

  const seen = new Set<string>()
  const rows: ImportRow[] = articles.map((article, index) => {
    const slug = slugs[index]
    const errors: string[] = []
    const warnings: string[] = []

    const topicId = topicBySlug.get(article.topic.trim()) ?? null
    if (!topicId) errors.push(`Unknown topic "${article.topic}".`)

    const authorSlug = article.author?.trim() || 'ns-ventures'
    const authorId = authorBySlug.get(authorSlug) ?? null
    if (!authorId) warnings.push(`Unknown author "${authorSlug}" — will be left unset.`)

    if (seen.has(slug)) errors.push('Duplicate slug inside this batch.')
    seen.add(slug)

    // The same checks the editor shows, so an import cannot smuggle in
    // something that would be flagged if it had been typed.
    const audit = auditPost({
      slug,
      title: article.title,
      excerpt: article.excerpt ?? null,
      body_md: article.body_md,
      seo_title: article.seo_title ?? null,
      seo_description: article.seo_description ?? null,
      key_takeaways: article.key_takeaways ?? [],
      faq: article.faq ?? [],
      hero_image_url: article.hero_image_url ?? null,
      hero_image_alt: article.hero_image_alt ?? null,
      og_image_url: article.og_image_url ?? null,
      topic_id: topicId,
      author_id: authorId,
    })
    for (const item of audit) {
      if (item.level === 'error') errors.push(`${item.label}: ${item.detail}`)
      else if (item.level === 'warning') warnings.push(`${item.label}: ${item.detail}`)
    }

    return {
      article,
      slug,
      existingId: existingBySlug.get(slug) ?? null,
      topicId,
      authorId,
      errors,
      warnings,
    }
  })

  return {
    rows,
    creatable: rows.filter((row) => !row.errors.length && !row.existingId).length,
    updatable: rows.filter((row) => !row.errors.length && row.existingId).length,
    blocked: rows.filter((row) => row.errors.length).length,
  }
}

export interface ImportResult {
  slug: string
  ok: boolean
  action: 'created' | 'updated' | 'skipped'
  message?: string
}

/** Writes the batch. Rows with errors are skipped, never silently fixed. */
export async function runImport(plan: ImportPlan): Promise<ImportResult[]> {
  const results: ImportResult[] = []

  for (const row of plan.rows) {
    if (row.errors.length) {
      results.push({ slug: row.slug, ok: false, action: 'skipped', message: row.errors[0] })
      continue
    }

    const draft: PostDraft = {
      slug: row.slug,
      locale: 'en',
      title: row.article.title.trim(),
      excerpt: row.article.excerpt?.trim() || null,
      body_md: row.article.body_md,
      topic_id: row.topicId,
      author_id: row.authorId,
      key_takeaways: row.article.key_takeaways ?? [],
      faq: row.article.faq ?? [],
      seo_title: row.article.seo_title?.trim() || null,
      seo_description: row.article.seo_description?.trim() || null,
      hero_image_url: row.article.hero_image_url?.trim() || null,
      hero_image_alt: row.article.hero_image_alt?.trim() || null,
      og_image_url: row.article.og_image_url?.trim() || null,
    }

    try {
      if (row.existingId) {
        // Status is deliberately absent on an update: re-importing to correct
        // a typo or attach an image must not quietly unpublish a live article.
        await updatePost(row.existingId, draft)
        results.push({ slug: row.slug, ok: true, action: 'updated' })
      } else {
        // New articles arrive as drafts. An import is a delivery, not a
        // publication.
        await createPost({ ...draft, status: 'draft' })
        results.push({ slug: row.slug, ok: true, action: 'created' })
      }
    } catch (error) {
      results.push({
        slug: row.slug,
        ok: false,
        action: 'skipped',
        message: error instanceof Error ? error.message : 'Write failed',
      })
    }
  }

  return results
}

export { auditScore }
