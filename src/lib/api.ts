import { getSupabase } from './supabase'
import type {
  BlogAuthor,
  BlogPost,
  BlogPostWithRelations,
  BlogRedirect,
  BlogTopic,
  PostStatus,
} from './types'

/** Columns every post read needs, with the two relations resolved. */
const POST_SELECT = `
  *,
  topic:blog_topics ( id, slug, name, group_name ),
  author:blog_authors ( id, slug, name )
`

export interface PostFilters {
  status?: PostStatus | 'all'
  topicId?: string | 'all'
  search?: string
}

export async function listPosts(filters: PostFilters = {}): Promise<BlogPostWithRelations[]> {
  let query = getSupabase()
    .from('blog_posts')
    .select(POST_SELECT)
    .order('updated_at', { ascending: false })

  if (filters.status && filters.status !== 'all') query = query.eq('status', filters.status)
  if (filters.topicId && filters.topicId !== 'all') query = query.eq('topic_id', filters.topicId)
  if (filters.search?.trim()) {
    const term = `%${filters.search.trim()}%`
    query = query.or(`title.ilike.${term},slug.ilike.${term},excerpt.ilike.${term}`)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []) as unknown as BlogPostWithRelations[]
}

export async function getPost(id: string): Promise<BlogPostWithRelations> {
  const { data, error } = await getSupabase()
    .from('blog_posts')
    .select(POST_SELECT)
    .eq('id', id)
    .single()
  if (error) throw new Error(error.message)
  return data as unknown as BlogPostWithRelations
}

/** Fields a client may write. `reading_minutes` and the timestamps are the
 *  database's business, and sending them would only let the two disagree. */
export type PostDraft = Partial<
  Pick<
    BlogPost,
    | 'slug' | 'locale' | 'topic_id' | 'author_id' | 'title' | 'excerpt' | 'body_md'
    | 'hero_image_url' | 'hero_image_alt' | 'key_takeaways' | 'faq' | 'seo_title'
    | 'seo_description' | 'canonical_url' | 'og_image_url' | 'noindex' | 'status'
    | 'published_at' | 'scheduled_for'
  >
>

export async function createPost(draft: PostDraft): Promise<BlogPost> {
  const { data, error } = await getSupabase()
    .from('blog_posts')
    .insert(draft)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as BlogPost
}

export async function updatePost(id: string, draft: PostDraft): Promise<BlogPost> {
  const { data, error } = await getSupabase()
    .from('blog_posts')
    .update(draft)
    .eq('id', id)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as BlogPost
}

export async function deletePost(id: string): Promise<void> {
  const { error } = await getSupabase().from('blog_posts').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function listTopics(): Promise<BlogTopic[]> {
  const { data, error } = await getSupabase()
    .from('blog_topics')
    .select('*')
    .order('sort_order', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as BlogTopic[]
}

export async function listAuthors(): Promise<BlogAuthor[]> {
  const { data, error } = await getSupabase()
    .from('blog_authors')
    .select('*')
    .order('name', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []) as BlogAuthor[]
}

export async function listRedirects(): Promise<BlogRedirect[]> {
  const { data, error } = await getSupabase()
    .from('blog_redirects')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as BlogRedirect[]
}

export async function deleteRedirect(fromPath: string): Promise<void> {
  const { error } = await getSupabase()
    .from('blog_redirects')
    .delete()
    .eq('from_path', fromPath)
  if (error) throw new Error(error.message)
}

/** How many posts sit under each topic, for the topics screen. */
export async function topicPostCounts(): Promise<Record<string, number>> {
  const { data, error } = await getSupabase().from('blog_posts').select('topic_id, status')
  if (error) throw new Error(error.message)
  const counts: Record<string, number> = {}
  for (const row of (data ?? []) as Array<{ topic_id: string | null; status: PostStatus }>) {
    if (!row.topic_id || row.status !== 'published') continue
    counts[row.topic_id] = (counts[row.topic_id] ?? 0) + 1
  }
  return counts
}

/**
 * Asks the portfolio project to rebuild, which is what actually puts a post
 * on the site: the blog is prerendered at build time, not fetched in the
 * browser, so published content is invisible until the next deploy.
 *
 * Fire-and-forget on purpose — the hook returns a job id, not a finished
 * deploy, and a failure here must never make the author think the save failed.
 */
export async function triggerDeploy(): Promise<{ ok: boolean; message: string }> {
  const hook = import.meta.env.VITE_DEPLOY_HOOK_URL as string | undefined
  if (!hook) {
    return { ok: false, message: 'No deploy hook configured — set VITE_DEPLOY_HOOK_URL.' }
  }
  try {
    const response = await fetch(hook, { method: 'POST' })
    return response.ok
      ? { ok: true, message: 'Rebuild queued — live in about a minute.' }
      : { ok: false, message: `Deploy hook returned ${response.status}.` }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Deploy hook failed.' }
  }
}
