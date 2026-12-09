import { useRef, useState, type DragEvent } from 'react'

import { uploadImage } from '../lib/uploads'

/**
 * Drop an image in, get a URL back.
 *
 * Accepts a drop, a click or a paste. Resizing and conversion happen in
 * lib/uploads before anything leaves the browser.
 */
export function ImageUpload({
  onUploaded,
  folder = 'posts',
  label = 'Drop an image here, or click to choose one',
  compact = false,
}: {
  onUploaded: (url: string, meta: { width: number; height: number; bytes: number }) => void
  folder?: string
  label?: string
  compact?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const handle = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError(null)
    setNote(null)
    try {
      const result = await uploadImage(file, folder)
      onUploaded(result.url, result)
      setNote(
        `${result.width ? `${result.width}×${result.height} · ` : ''}${(result.bytes / 1024).toFixed(0)} KB`,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setBusy(false)
    }
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setOver(false)
    void handle(event.dataTransfer.files?.[0])
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        onPaste={(e) => {
          const file = e.clipboardData?.files?.[0]
          if (file) void handle(file)
        }}
        disabled={busy}
        className={`w-full cursor-pointer rounded-lg border border-dashed text-center transition-colors ${
          compact ? 'px-3 py-3' : 'px-4 py-7'
        } ${
          over
            ? 'border-cyan bg-cyan/5'
            : 'border-border bg-white hover:border-cyan hover:bg-cyan/4'
        } disabled:cursor-wait`}
      >
        <span className="block text-sm font-medium text-navy">
          {busy ? 'Uploading…' : label}
        </span>
        {!compact && !busy && (
          <span className="mt-1 block text-xs text-slate">
            JPEG, PNG, WebP or SVG. Resized to 1600px and converted to WebP automatically.
          </span>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handle(e.target.files?.[0])
          e.target.value = ''
        }}
      />

      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
      {note && !error && <p className="mt-2 text-xs text-good">Uploaded — {note}</p>}
    </div>
  )
}
