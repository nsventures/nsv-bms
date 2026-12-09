import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { Shell } from './components/Shell'
import { LoginPage } from './pages/LoginPage'
import { PostsPage } from './pages/PostsPage'
import { PostEditorPage } from './pages/PostEditorPage'
import { TopicsPage } from './pages/TopicsPage'
import { ImportPage } from './pages/ImportPage'
import { RedirectsPage } from './pages/RedirectsPage'
import { isAdmin } from './lib/auth'
import { getSupabase, isConfigured } from './lib/supabase'

type Gate = 'checking' | 'out' | 'denied' | 'in'

export default function App() {
  const [gate, setGate] = useState<Gate>('checking')
  const [email, setEmail] = useState<string | null>(null)

  const check = useCallback(async () => {
    if (!isConfigured()) {
      setGate('out')
      return
    }
    const { data } = await getSupabase().auth.getSession()
    if (!data.session) {
      setGate('out')
      setEmail(null)
      return
    }
    setEmail(data.session.user.email ?? null)
    // Signed in is not the same as allowed: `is_admin()` is asked every time,
    // so revoking someone takes effect on their next page load rather than
    // whenever their token happens to expire.
    setGate((await isAdmin()) ? 'in' : 'denied')
  }, [])

  useEffect(() => {
    void check()
    if (!isConfigured()) return
    const {
      data: { subscription },
    } = getSupabase().auth.onAuthStateChange(() => {
      void check()
    })
    return () => subscription.unsubscribe()
  }, [check])

  if (gate === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate">
        Loading…
      </div>
    )
  }

  if (gate !== 'in') {
    return <LoginPage denied={gate === 'denied'} email={email} />
  }

  return (
    <BrowserRouter>
      <Shell email={email}>
        <Routes>
          <Route path="/" element={<Navigate to="/posts" replace />} />
          <Route path="/posts" element={<PostsPage />} />
          <Route path="/posts/new" element={<PostEditorPage />} />
          <Route path="/posts/:id" element={<PostEditorPage />} />
          <Route path="/topics" element={<TopicsPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/redirects" element={<RedirectsPage />} />
          <Route path="*" element={<Navigate to="/posts" replace />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  )
}
