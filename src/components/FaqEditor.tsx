import type { FaqPair } from '../lib/types'

/**
 * Questions and answers, which become FAQPage schema on the published post.
 *
 * Worth filling in even when the article covers the same ground in prose: an
 * answer engine matches a question to a question far more readily than to a
 * paragraph that happens to contain the answer.
 */
export function FaqEditor({
  value,
  onChange,
}: {
  value: FaqPair[]
  onChange: (next: FaqPair[]) => void
}) {
  const set = (index: number, patch: Partial<FaqPair>) =>
    onChange(value.map((pair, i) => (i === index ? { ...pair, ...patch } : pair)))

  return (
    <div className="space-y-3">
      {value.map((pair, index) => (
        <div key={index} className="rounded-lg border border-border p-3">
          <div className="flex gap-2">
            <input
              className="field"
              placeholder="Question"
              value={pair.q}
              onChange={(e) => set(index, { q: e.target.value })}
            />
            <button
              type="button"
              className="btn-ghost px-3"
              aria-label="Remove question"
              onClick={() => onChange(value.filter((_, i) => i !== index))}
            >
              ×
            </button>
          </div>
          <textarea
            className="field mt-2 min-h-[4.5rem] resize-y"
            placeholder="Answer — two or three sentences, complete on its own."
            value={pair.a}
            onChange={(e) => set(index, { a: e.target.value })}
          />
        </div>
      ))}
      {value.length < 10 && (
        <button
          type="button"
          className="btn-ghost w-full"
          onClick={() => onChange([...value, { q: '', a: '' }])}
        >
          + Add question
        </button>
      )}
    </div>
  )
}
