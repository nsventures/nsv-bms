import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export function isConfigured(): boolean {
  return Boolean(url && anonKey)
}

let client: SupabaseClient | null = null

/**
 * The anon key, deliberately — not a service role key.
 *
 * Every write in this app goes through RLS as the signed-in user, and the
 * policies only let `is_admin()` through. A service key in a browser bundle
 * would hand full database access to anyone who opened devtools.
 */
export function getSupabase(): SupabaseClient {
  if (!client) {
    if (!url || !anonKey) {
      throw new Error('Supabase is not configured — copy .env.example to .env.local')
    }
    client = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  }
  return client
}

export const PUBLIC_SITE_URL = (
  (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined) || 'https://www.nsventures.in'
).replace(/\/+$/, '')

/**
 * Alias for the name the portfolio admin uses. Same client either way —
 * two createClient calls would mean two auth sessions in one tab.
 */
export const isSupabaseConfigured = isConfigured

/** Public URL for a tour thumbnail in the tour-thumbs bucket. */
export function getTourThumbPublicUrl(path: string): string {
  const normalized = path.replace(/^\/+/, '').replace(/^tour-thumbs\//, '')
  return `${(url ?? '').replace(/\/+$/, '')}/storage/v1/object/public/tour-thumbs/${normalized}`
}
