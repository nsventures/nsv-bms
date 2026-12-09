/**
 * Slug rules, shared by the editor and anything that writes posts directly.
 *
 * A slug is an address. Once a post is published its slug is a URL other
 * people may link to, which is why the database leaves a redirect behind when
 * one changes (see blog_posts_before_write). The editor still warns first —
 * a redirect is a repair, not a free action.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’"]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '')
}

/** Words that add length to a URL without adding meaning. */
const STOP_WORDS = new Set([
  'a', 'an', 'and', 'the', 'for', 'of', 'to', 'in', 'on', 'with', 'your', 'our',
  'that', 'this', 'is', 'are', 'how', 'why', 'what',
])

/** A tighter slug for long headlines — keeps the words that carry the query. */
export function slugifyTitle(title: string): string {
  const base = slugify(title)
  if (base.length <= 60) return base
  const kept = base.split('-').filter((word) => !STOP_WORDS.has(word))
  return kept.join('-').slice(0, 70).replace(/-+$/, '') || base
}

export const LOCALE_DEFAULT = 'en'

/** Must match public.blog_post_path() in the schema exactly. */
export function postPath(locale: string, slug: string): string {
  return locale === LOCALE_DEFAULT ? `/blogs/${slug}` : `/${locale}/blogs/${slug}`
}
