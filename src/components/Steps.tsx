export interface Step {
  id: string
  label: string
  hint: string
}

/**
 * The step rail.
 *
 * Every step stays clickable rather than unlocking in sequence — a writer
 * fixing one line in the body should not have to walk back through four
 * screens to reach it. The numbering is there to say how much is left, not to
 * gate anything.
 */
export function Steps({
  steps,
  current,
  onSelect,
  issues,
}: {
  steps: Step[]
  current: number
  onSelect: (index: number) => void
  /** Step id → count of blocking problems, shown as a dot. */
  issues?: Record<string, number>
}) {
  return (
    <ol className="flex flex-wrap items-stretch gap-2">
      {steps.map((step, index) => {
        const active = index === current
        const done = index < current
        const problems = issues?.[step.id] ?? 0

        return (
          <li key={step.id} className="min-w-[8.5rem] flex-1">
            <button
              type="button"
              onClick={() => onSelect(index)}
              aria-current={active ? 'step' : undefined}
              className={`group w-full cursor-pointer rounded-xl border px-3 py-2.5 text-left transition-all duration-200 ${
                active
                  ? 'border-cyan bg-white shadow-[0_2px_4px_rgba(0,45,84,0.06),0_14px_32px_-20px_rgba(41,171,226,0.9)]'
                  : 'border-border bg-white/60 hover:border-cyan/50 hover:bg-white'
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    active
                      ? 'bg-cyan text-white'
                      : done
                        ? 'bg-good/15 text-good'
                        : 'bg-navy/8 text-slate'
                  }`}
                >
                  {done ? '✓' : index + 1}
                </span>
                <span
                  className={`truncate text-[13px] font-semibold ${active ? 'text-navy' : 'text-slate'}`}
                >
                  {step.label}
                </span>
                {problems > 0 && (
                  <span
                    className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-danger"
                    title={`${problems} to fix`}
                  />
                )}
              </span>
              <span className="mt-1 block truncate text-[11px] text-slate-light">{step.hint}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
