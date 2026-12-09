/** A plain editable list of short strings — used for key takeaways. */
export function ListEditor({
  values,
  onChange,
  placeholder,
  max = 6,
}: {
  values: string[]
  onChange: (next: string[]) => void
  placeholder: string
  max?: number
}) {
  const set = (index: number, value: string) =>
    onChange(values.map((item, i) => (i === index ? value : item)))

  return (
    <div className="space-y-2">
      {values.map((value, index) => (
        <div key={index} className="flex gap-2">
          <input
            className="field"
            value={value}
            placeholder={placeholder}
            onChange={(e) => set(index, e.target.value)}
          />
          <button
            type="button"
            className="btn-ghost px-3"
            aria-label="Remove"
            onClick={() => onChange(values.filter((_, i) => i !== index))}
          >
            ×
          </button>
        </div>
      ))}
      {values.length < max && (
        <button type="button" className="btn-ghost w-full" onClick={() => onChange([...values, ''])}>
          + Add
        </button>
      )}
    </div>
  )
}
