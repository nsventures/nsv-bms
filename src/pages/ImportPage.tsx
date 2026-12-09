import { useState } from 'react'
import { Link } from 'react-router-dom'

import {
  parseBatch,
  planImport,
  runImport,
  type ImportPlan,
  type ImportResult,
} from '../lib/importPosts'

const SAMPLE = `[
  {
    "topic": "real-estate-locality-films",
    "title": "Locality films: what a buyer actually needs to see",
    "excerpt": "One line that doubles as the meta description.",
    "body_md": "## A section\\n\\nMarkdown body.",
    "key_takeaways": ["A flat factual statement."],
    "faq": [{ "q": "A question?", "a": "An answer." }]
  }
]`

/**
 * Brings a batch of written articles in through the Studio.
 *
 * The point of doing it here rather than with SQL is that this path is the
 * ordinary one: RLS as the signed-in admin, the same triggers, and the same
 * pre-publish audit. Problems show up on this screen rather than in Search
 * Console.
 */
export function ImportPage() {
  const [text, setText] = useState('')
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [results, setResults] = useState<ImportResult[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const check = async () => {
    setBusy(true)
    setError(null)
    setResults(null)
    const { articles, error: parseError } = parseBatch(text)
    if (parseError) {
      setError(parseError)
      setPlan(null)
      setBusy(false)
      return
    }
    try {
      setPlan(await planImport(articles))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check the batch')
    } finally {
      setBusy(false)
    }
  }

  const apply = async () => {
    if (!plan) return
    setBusy(true)
    try {
      setResults(await runImport(plan))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1 className="text-xl font-bold tracking-tight">Import articles</h1>
      <p className="mt-1.5 max-w-2xl text-sm text-slate">
        Paste a JSON array of articles. Everything lands as a draft and runs the same checks as
        a post typed here — an import is a delivery, not a publication.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div>
          <textarea
            className="field mono min-h-[26rem] resize-y leading-relaxed"
            placeholder={SAMPLE}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setPlan(null)
              setResults(null)
            }}
            data-testid="import-input"
          />
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="btn-ghost"
              disabled={busy || !text.trim()}
              onClick={() => void check()}
              data-testid="import-check"
            >
              {busy && !plan ? 'Checking…' : 'Check batch'}
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={busy || !plan || plan.creatable + plan.updatable === 0}
              onClick={() => void apply()}
              data-testid="import-apply"
            >
              {plan
                ? `Import ${plan.creatable + plan.updatable} article${
                    plan.creatable + plan.updatable === 1 ? '' : 's'
                  }`
                : 'Import'}
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        </div>

        <aside className="space-y-4">
          {plan && (
            <div className="card p-4" data-testid="import-plan">
              <p className="label mb-2">Batch</p>
              <p className="text-sm text-slate">
                <span className="font-semibold text-good">{plan.creatable}</span> new ·{' '}
                <span className="font-semibold text-navy">{plan.updatable}</span> updating ·{' '}
                <span className={`font-semibold ${plan.blocked ? 'text-danger' : 'text-slate'}`}>
                  {plan.blocked}
                </span>{' '}
                blocked
              </p>

              <ul className="mt-4 space-y-3">
                {plan.rows.map((row) => (
                  <li key={row.slug} className="border-t border-border/60 pt-3 first:border-0 first:pt-0">
                    <p className="text-[13px] font-semibold text-navy">{row.article.title}</p>
                    <p className="mono text-slate-light">/blogs/{row.slug}</p>
                    {row.existingId && (
                      <p className="mt-1 text-[12px] text-navy">Already exists — will update.</p>
                    )}
                    {row.errors.map((message) => (
                      <p key={message} className="mt-1 text-[12px] text-danger">{message}</p>
                    ))}
                    {row.warnings.map((message) => (
                      <p key={message} className="mt-1 text-[12px] text-warn">{message}</p>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {results && (
            <div className="card p-4" data-testid="import-results">
              <p className="label mb-2">Result</p>
              <ul className="space-y-1.5">
                {results.map((result) => (
                  <li key={result.slug} className="text-[13px]">
                    <span className={result.ok ? 'text-good' : 'text-danger'}>
                      {result.ok ? '✓' : '×'}
                    </span>{' '}
                    <span className="mono">{result.slug}</span>{' '}
                    <span className="text-slate">
                      {result.action}
                      {result.message ? ` — ${result.message}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <Link to="/posts" className="btn-ghost mt-4 w-full">
                Review the drafts
              </Link>
            </div>
          )}
        </aside>
      </div>
    </>
  )
}
