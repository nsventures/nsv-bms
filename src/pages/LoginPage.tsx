import { useState, type FormEvent } from 'react'

import { signIn, signOut } from '../lib/auth'
import { isConfigured } from '../lib/supabase'

export function LoginPage({ denied, email }: { denied: boolean; email: string | null }) {
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const configured = isConfigured()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(form.email.trim(), form.password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-deep px-5">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center gap-3">
          <img src="/logo.png" alt="NS Ventures" width={500} height={123} className="h-9 w-auto" />
          <span className="text-[11px] font-semibold tracking-[0.18em] text-cyan uppercase">
            Blog Studio
          </span>
        </div>

        {!configured ? (
          <div className="card mt-7 p-5 text-sm text-slate">
            Supabase is not configured. Copy <code className="mono">.env.example</code> to{' '}
            <code className="mono">.env.local</code> and fill in the project URL and anon key —
            the same pair the portfolio app uses.
          </div>
        ) : denied ? (
          <div className="card mt-7 p-5 text-sm text-slate">
            <p className="font-semibold text-navy">Not an admin</p>
            <p className="mt-2">
              {email} is signed in, but is not on the admin list for this project. Ask someone
              who already has access to add you.
            </p>
            <button type="button" className="btn-ghost mt-4 w-full" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="card mt-7 space-y-4 p-5">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                required
                autoComplete="username"
                className="field"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                className="field"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            </div>
            {error && <p className="text-sm text-danger">{error}</p>}
            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
