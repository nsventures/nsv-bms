import { getSupabase } from './supabase'

/**
 * Whether the signed-in user may write.
 *
 * `is_admin()` is the same function the portfolio's admin uses, so there is
 * one list of admins across both tools. Asking the database rather than
 * trusting a claim in the JWT means revoking someone takes effect at once.
 */
export async function isAdmin(): Promise<boolean> {
  const { data, error } = await getSupabase().rpc('is_admin')
  if (error) return false
  return data === true
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message)
}

export async function signOut(): Promise<void> {
  await getSupabase().auth.signOut()
}
