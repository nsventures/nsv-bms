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
