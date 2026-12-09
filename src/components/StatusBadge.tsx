import type { PostStatus } from '../lib/types'

const TONE: Record<PostStatus, string> = {
  draft: 'bg-slate/10 text-slate',
  scheduled: 'bg-warn/15 text-warn',
  published: 'bg-good/15 text-good',
  archived: 'bg-navy/10 text-navy/50',
}

export function StatusBadge({ status }: { status: PostStatus }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${TONE[status]}`}
    >
      {status}
    </span>
  )
}
