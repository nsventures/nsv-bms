/** Mirrors the tables in supabase/migrations/blog_001_schema.sql. */

export type PostStatus = 'draft' | 'scheduled' | 'published' | 'archived'

/** Only `en` ships. The column and the routing exist so adding one is content
 *  work rather than a migration — see the schema's header comment. */
export type Locale = 'en'

export interface BlogTopic {
  id: string
  slug: string
  name: string
  group_name: string
  description: string | null
  sort_order: number
  seo_title: string | null
  seo_description: string | null
  hero_image_url: string | null
  is_active: boolean
}

export interface BlogAuthor {
  id: string
  slug: string
  name: string
  role: string | null
  bio: string | null
  avatar_url: string | null
  links: Record<string, string>
  is_active: boolean
}

export interface FaqPair {
  q: string
  a: string
}

export interface BlogPost {
  id: string
  slug: string
  locale: Locale
  translation_group: string
  topic_id: string | null
  author_id: string | null
  title: string
  excerpt: string | null
  body_md: string
  hero_image_url: string | null
  hero_image_alt: string | null
  reading_minutes: number
  key_takeaways: string[]
  faq: FaqPair[]
  seo_title: string | null
  seo_description: string | null
  canonical_url: string | null
  og_image_url: string | null
  noindex: boolean
  status: PostStatus
  published_at: string | null
  scheduled_for: string | null
  created_at: string
  updated_at: string
}

/** A post with its relations resolved, as the list and editor read it. */
export interface BlogPostWithRelations extends BlogPost {
  topic: Pick<BlogTopic, 'id' | 'slug' | 'name' | 'group_name'> | null
  author: Pick<BlogAuthor, 'id' | 'slug' | 'name'> | null
}

export interface BlogRedirect {
  from_path: string
  to_path: string
  permanent: boolean
  reason: string | null
  created_at: string
}
