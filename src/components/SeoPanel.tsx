import { auditPost, auditScore, effectiveDescription, effectiveTitle } from '../lib/seoAudit'
import { postPath } from '../lib/slug'
import { PUBLIC_SITE_URL } from '../lib/supabase'
import type { BlogPost } from '../lib/types'

const DOT: Record<string, string> = {
  error: 'bg-danger',
  warning: 'bg-warn',
  ok: 'bg-good',
}

/** What the post will look like in a result, and what is wrong with it. */
export function SeoPanel({ post }: { post: Partial<BlogPost> }) {
  const items = auditPost(post)
  const score = auditScore(items)
  const title = effectiveTitle(post)
  const description = effectiveDescription(post)
  const url = `${PUBLIC_SITE_URL}${postPath(post.locale ?? 'en', post.slug ?? '')}`

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <p className="label">Search preview</p>
        <div className="mt-2">
          <p className="mono truncate text-[12px] text-slate">{url}</p>
          <p className="mt-0.5 truncate text-[17px] leading-snug text-[#1a0dab]">
            {title || 'Untitled post'}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-slate">
            {description || 'No meta description — Google will write one from the page.'}
          </p>
        </div>
      </div>

      <div className="card p-4">
        <div className="flex items-center justify-between">
          <p className="label mb-0">Pre-publish checks</p>
          <span
            className={`text-xs font-semibold ${
              score.errors ? 'text-danger' : score.warnings ? 'text-warn' : 'text-good'
            }`}
          >
            {score.errors
              ? `${score.errors} to fix`
              : score.warnings
                ? `${score.warnings} to review`
                : 'All clear'}
          </span>
        </div>

        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li key={item.id} className="flex gap-2.5 text-[13px] leading-snug">
              <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${DOT[item.level]}`} />
              <span>
                <span className="font-semibold text-navy">{item.label}</span>
                <span className="text-slate"> — {item.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
