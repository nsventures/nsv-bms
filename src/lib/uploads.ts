import { getSupabase } from './supabase'

/**
 * Image uploads for articles.
 *
 * Files go to the public `blog-media` bucket (see the migration) and come back
 * as a plain public URL. Public rather than signed because the site prerenders
 * `<img src>` into static HTML — a signed URL would expire long before the
 * next build, and a crawler would get a broken image.
 *
 * Resized before upload rather than after: a 6 MB phone photo dropped into an
 * article is 6 MB every reader pays for, and nothing on the page is rendered
 * wider than about 1600px.
 */
const BUCKET = 'blog-media'
const MAX_WIDTH = 1600
const MAX_BYTES = 8 * 1024 * 1024

export interface UploadResult {
  url: string
  path: string
  width: number
  height: number
  bytes: number
}

const slugifyFilename = (name: string) =>
  name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'image'

/**
 * Draws the file to a canvas at no more than MAX_WIDTH and re-encodes as WebP.
 *
 * SVG is passed through untouched — rasterising a logo would be the opposite
 * of what anyone wants — and so is anything already small enough, so a
 * hand-optimised image is not quietly re-encoded.
 */
async function prepare(file: File): Promise<{ blob: Blob; width: number; height: number; ext: string }> {
  if (file.type === 'image/svg+xml') {
    return { blob: file, width: 0, height: 0, ext: 'svg' }
  }

  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_WIDTH / bitmap.width)

  if (scale === 1 && file.size < 400 * 1024) {
    bitmap.close()
    return {
      blob: file,
      width: bitmap.width,
      height: bitmap.height,
      ext: file.type.split('/')[1] ?? 'jpg',
    }
  }

  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not read that image')
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.86),
  )
  if (!blob) throw new Error('Could not convert that image')
  return { blob, width, height, ext: 'webp' }
}

export async function uploadImage(file: File, folder = 'posts'): Promise<UploadResult> {
  if (!file.type.startsWith('image/')) throw new Error('That is not an image.')
  if (file.size > MAX_BYTES * 4) throw new Error('That file is enormous — try a smaller one.')

  const { blob, width, height, ext } = await prepare(file)
  if (blob.size > MAX_BYTES) throw new Error('Still over 8 MB after resizing.')

  // Date-prefixed so the bucket stays browsable, random-suffixed so two
  // uploads of "hero.jpg" never collide.
  const stamp = new Date().toISOString().slice(0, 10)
  const unique = Math.random().toString(36).slice(2, 8)
  const path = `${folder}/${stamp}-${slugifyFilename(file.name)}-${unique}.${ext}`

  const supabase = getSupabase()
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    cacheControl: '31536000',
    contentType: blob.type || file.type,
    upsert: false,
  })
  if (error) throw new Error(error.message)

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return { url: data.publicUrl, path, width, height, bytes: blob.size }
}

export async function deleteImage(path: string): Promise<void> {
  const { error } = await getSupabase().storage.from(BUCKET).remove([path])
  if (error) throw new Error(error.message)
}
