import { useState, type FormEvent } from 'react'

import { sendPasswordReset, signIn, signOut, updatePassword } from '../lib/auth'
import { endPasswordRecovery, isPasswordRecovery } from '../lib/authRecovery'
import { isConfigured } from '../lib/supabase'

type Mode = 'login' | 'forgot' | 'new-password'

export function LoginPage({ denied, email }: { denied: boolean; email: string | null }) {
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // A recovery link lands here with a session already established, so the
  // ask is a new password rather than the old one.
  const [mode, setMode] = useState<Mode>(() => (isPasswordRecovery() ? 'new-password' : 'login'))
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const configured = isConfigured()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (mode === 'forgot') {
        await sendPasswordReset(form.email.trim())
        setNotice('If that address has an account, a reset link is on its way.')
      } else if (mode === 'new-password') {
        if (newPassword.length < 8) throw new Error('Use at least 8 characters.')
        if (newPassword !== confirmPassword) throw new Error('The two passwords do not match.')
        await updatePassword(newPassword)
        endPasswordRecovery()
        setMode('login')
        setNotice('Password changed. You are signed in.')
      } else {
        await signIn(form.email.trim(), form.password)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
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
            NS Ventures Admin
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
            {mode === 'new-password' ? (
              <>
                <p className="text-sm text-slate">Choose a new password for your account.</p>
                <div>
                  <label className="label" htmlFor="new-password">New password</label>
                  <input
                    id="new-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    className="field"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="confirm-password">Confirm password</label>
                  <input
                    id="confirm-password"
                    type="password"
                    required
                    autoComplete="new-password"
                    className="field"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <>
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
                {mode === 'login' && (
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
                )}
              </>
            )}

            {error && <p className="text-sm text-danger">{error}</p>}
            {notice && <p className="text-sm text-good">{notice}</p>}

            <button type="submit" className="btn-primary w-full" disabled={busy}>
              {busy
                ? 'Working…'
                : mode === 'forgot'
                  ? 'Email me a link'
                  : mode === 'new-password'
                    ? 'Save password'
                    : 'Sign in'}
            </button>

            <button
              type="button"
              className="btn-ghost w-full"
              onClick={() => {
                setError(null)
                setNotice(null)
                if (mode === 'login') {
                  setMode('forgot')
                } else {
                  // Backing out of the recovery form should not strand anyone
                  // on it next time they load the page.
                  endPasswordRecovery()
                  setMode('login')
                }
              }}
            >
              {mode === 'login' ? 'Forgot password?' : 'Back to sign in'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
