import { Loader2, Lock, Mail, User } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/auth'

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()

  useEffect(() => {
    if (user) navigate('/progress', { replace: true })
  }, [user, navigate])

  if (!supabase) {
    return (
      <PageShell>
        <p className="text-muted">Accounts are not configured on this deployment.</p>
      </PageShell>
    )
  }

  const client = supabase

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'signup') {
        const { data, error: err } = await client.auth.signUp({
          email,
          password,
          options: { data: { full_name: name }, emailRedirectTo: window.location.origin + '/progress' },
        })
        if (err) throw err
        if (!data.session) {
          setInfo('Check your inbox to confirm your email, then log in.')
        } else {
          toast.success('Account created — welcome!')
        }
      } else {
        const { error: err } = await client.auth.signInWithPassword({ email, password })
        if (err) throw err
        toast.success('Welcome back!')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell>
      <div className="mx-auto max-w-md">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-3xl p-8 relative overflow-hidden">
          <div className="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-primary/15 blur-3xl" aria-hidden />
          <h1 className="font-display text-3xl relative">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p className="text-sm text-muted mt-2 relative">
            Save every resume version, track your match score over time and get coaching that remembers your progress.
          </p>

          <div className="mt-6 grid grid-cols-2 rounded-full bg-white/5 p-1 text-sm relative" role="tablist">
            {(['login', 'signup'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m)
                  setError(null)
                  setInfo(null)
                }}
                className={cn('relative rounded-full py-2 cursor-pointer', mode === m ? 'text-bg' : 'text-muted')}
              >
                {mode === m ? <motion.span layoutId="auth-pill" className="absolute inset-0 rounded-full bg-primary" /> : null}
                <span className="relative">{m === 'login' ? 'Log in' : 'Sign up'}</span>
              </button>
            ))}
          </div>

          <form className="mt-6 space-y-3 relative" onSubmit={(e) => void submit(e)}>
            {mode === 'signup' ? (
              <Field icon={User}>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" aria-label="Full name" autoComplete="name" className="w-full bg-transparent outline-none" />
              </Field>
            ) : null}
            <Field icon={Mail}>
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" autoComplete="email" className="w-full bg-transparent outline-none" />
            </Field>
            <Field icon={Lock}>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 characters)"
                aria-label="Password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full bg-transparent outline-none"
              />
            </Field>
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            {info ? <p className="text-sm text-success">{info}</p> : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {mode === 'login' ? 'Log in' : 'Create account'}
            </Button>
          </form>
        </motion.div>
      </div>
    </PageShell>
  )
}

function Field({ icon: Icon, children }: { icon: typeof Mail; children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-3 rounded-xl bg-bg border border-border px-3 py-2.5 focus-within:border-primary transition">
      <Icon className="size-4 text-muted shrink-0" aria-hidden />
      {children}
    </label>
  )
}
