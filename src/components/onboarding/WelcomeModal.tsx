import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { parseApiError, subscribe } from '@/lib/api'
import { usePrefsStore } from '@/store/prefs'

const PHONE_RE = /^(?:\+?91|0)?[6-9]\d{9}$/
const EMAIL_RE = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/

/**
 * First-visit sign-up: name, email and Indian mobile number + explicit consent.
 * Shown until the visitor signs up; details power personalised alerts.
 */
export function WelcomeModal() {
  const t = useT()
  const { subscriber, lang, setLang, setSubscriber } = usePrefsStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const firstField = useRef<HTMLInputElement>(null)
  const location = useLocation()

  // Never block someone arriving from an email's unsubscribe link.
  const isUnsubscribeLink = location.pathname === '/alerts' && new URLSearchParams(location.search).has('unsubscribe')
  const open = !subscriber && !isUnsubscribeLink

  useEffect(() => {
    if (!open) return
    firstField.current?.focus()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  if (!open) return null

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    const cleanPhone = phone.replace(/[\s\-()]/g, '')
    if (name.trim().length < 2) return setError(t('onb.err.name'))
    if (!EMAIL_RE.test(email.trim())) return setError(t('onb.err.email'))
    if (!PHONE_RE.test(cleanPhone)) return setError(t('onb.err.phone'))
    if (!consent) return setError(t('onb.err.consent'))
    setBusy(true)
    try {
      const created = await subscribe({ name: name.trim(), email: email.trim(), phone: cleanPhone, language: lang, consent })
      setSubscriber(created)
      toast.success(t('onb.welcome', { name: created.name.split(' ')[0] }))
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(false)
    }
  }

  const field = 'mt-1 w-full rounded-xl bg-bg border border-border px-3 py-2 min-h-11 text-foreground'

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/70 backdrop-blur-sm p-4" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        className="glass w-full max-w-lg rounded-3xl p-6 sm:p-8 max-h-[92svh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.28em] text-primary">CareerCratly.AI</p>
            <h2 id="welcome-title" className="font-display text-2xl sm:text-3xl mt-2">
              {t('onb.title')}
            </h2>
          </div>
          <div className="flex rounded-full border border-border p-1 text-xs shrink-0" role="group" aria-label={t('onb.lang')}>
            {(['en', 'hi'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`rounded-full px-3 py-1.5 cursor-pointer ${lang === code ? 'bg-primary text-bg' : 'text-muted'}`}
              >
                {code === 'en' ? 'English' : 'हिंदी'}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-muted mt-3">{t('onb.sub')}</p>

        <form className="mt-6 space-y-4" onSubmit={(e) => void onSubmit(e)} noValidate>
          <label className="block text-sm">
            {t('onb.name')}
            <input ref={firstField} className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required />
          </label>
          <label className="block text-sm">
            {t('onb.email')}
            <input className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} required />
          </label>
          <label className="block text-sm">
            {t('onb.phone')}
            <div className="mt-1 flex items-stretch gap-2">
              <span className="rounded-xl border border-border px-3 grid place-items-center text-muted">+91</span>
              <input
                className={`${field} mt-0`}
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel-national"
                placeholder="98765 43210"
                maxLength={16}
                required
              />
            </div>
            <span className="text-xs text-muted">{t('onb.phoneHint')}</span>
          </label>
          <label className="flex gap-3 items-start text-xs text-muted cursor-pointer">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-primary)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>{t('onb.consent')}</span>
          </label>
          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? t('onb.saving') : t('onb.submit')}
          </Button>
        </form>
      </div>
    </div>
  )
}
