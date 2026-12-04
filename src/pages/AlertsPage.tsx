import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ExternalLink } from 'lucide-react'
import { ErrorState, LoadingState } from '@/components/common/ErrorState'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { getAlerts, getSubscriber, parseApiError, sendAlertNow, unsubscribe } from '@/lib/api'
import { usePrefsStore } from '@/store/prefs'
import type { AlertNotification } from '@/types'

export function AlertsPage() {
  const t = useT()
  const [params, setParams] = useSearchParams()
  const { subscriber, setSubscriber } = usePrefsStore()
  const [alerts, setAlerts] = useState<AlertNotification[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const unsubscribeId = params.get('unsubscribe')

  const refresh = useCallback(async () => {
    if (!subscriber) return
    setError(null)
    try {
      const [profile, history] = await Promise.all([getSubscriber(subscriber.id), getAlerts(subscriber.id)])
      setSubscriber(profile)
      setAlerts(history)
    } catch (err) {
      const parsed = parseApiError(err)
      if (parsed.code === 'not_found') setSubscriber(null)
      else setError(parsed.message)
    }
    // subscriber.id is the only dependency that matters; the object itself changes on refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscriber?.id, setSubscriber])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const doUnsubscribe = async (id: string) => {
    setBusy(true)
    try {
      await unsubscribe(id)
    } catch (err) {
      if (parseApiError(err).code !== 'not_found') {
        toast.error(parseApiError(err).message)
        setBusy(false)
        return
      }
    }
    if (subscriber?.id === id) setSubscriber(null)
    setAlerts([])
    setDone(true)
    setBusy(false)
    params.delete('unsubscribe')
    setParams(params, { replace: true })
    toast.success(t('alerts.unsubscribed'))
  }

  const onSendNow = async () => {
    if (!subscriber) return
    setBusy(true)
    setError(null)
    try {
      const record = await sendAlertNow(subscriber.id)
      setAlerts((prev) => [record, ...prev])
      toast.success(t('alerts.sent'))
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(false)
    }
  }

  if (unsubscribeId) {
    return (
      <PageShell>
        <div className="glass rounded-3xl p-8 max-w-xl">
          <h1 className="font-display text-3xl">{t('alerts.unsubscribe')}</h1>
          <p className="text-muted mt-3">{t('alerts.confirmUnsub')}</p>
          <Button className="mt-6" variant="secondary" disabled={busy} onClick={() => void doUnsubscribe(unsubscribeId)}>
            {t('alerts.unsubscribe')}
          </Button>
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell>
      <p className="text-xs uppercase tracking-[0.28em] text-primary">{t('alerts.kicker')}</p>
      <h1 className="font-display text-3xl sm:text-5xl mt-3">{t('alerts.title')}</h1>

      {done ? <p className="mt-6 text-success">{t('alerts.unsubscribed')}</p> : null}
      {!subscriber ? <p className="mt-6 text-muted">{t('alerts.signupFirst')}</p> : null}

      {subscriber ? (
        <>
          <section className="mt-8 grid gap-4 lg:grid-cols-3">
            <div className="glass rounded-2xl p-6 lg:col-span-2">
              <p className="font-display text-xl">{t('alerts.profile')}</p>
              <p className="text-sm text-muted mt-1">
                {subscriber.name} · {subscriber.email} · {subscriber.phone}
              </p>
              {subscriber.target_role ? (
                <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <Stat label={t('alerts.role')} value={subscriber.target_role} />
                  <Stat label={t('alerts.score')} value={subscriber.resume_score != null ? `${subscriber.resume_score}/100` : '—'} />
                  <Stat label={t('alerts.city')} value={subscriber.location || 'India'} />
                  <Stat label={t('alerts.gaps')} value={subscriber.missing_skills.slice(0, 3).join(', ') || '—'} />
                </dl>
              ) : (
                <p className="mt-4 text-sm">
                  {t('alerts.noProfile')}{' '}
                  <Link to="/resume-analyzer" className="text-primary underline">
                    {t('nav.resume')}
                  </Link>
                </p>
              )}
              <p className="text-xs text-muted mt-4">
                {subscriber.email_delivery === 'smtp' ? t('alerts.delivery.smtp') : t('alerts.delivery.preview')}
              </p>
            </div>
            <div className="glass rounded-2xl p-6 flex flex-col gap-3 justify-center">
              <Button onClick={() => void onSendNow()} disabled={busy || !subscriber.target_role}>
                {t('alerts.sendNow')}
              </Button>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(t('alerts.confirmUnsub'))) void doUnsubscribe(subscriber.id)
                }}
              >
                {t('alerts.unsubscribe')}
              </Button>
            </div>
          </section>

          {busy ? <LoadingState className="mt-6" title="…" /> : null}
          {error ? (
            <div className="mt-6">
              <ErrorState message={error} onRetry={() => void refresh()} />
            </div>
          ) : null}

          <h2 className="font-display text-2xl mt-10">{t('alerts.history')}</h2>
          {alerts.length === 0 ? <p className="text-muted mt-3">{t('alerts.empty')}</p> : null}
          <div className="mt-4 space-y-4">
            {alerts.map((alert) => (
              <AlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        </>
      ) : null}
    </PageShell>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1">{value}</dd>
    </div>
  )
}

function AlertCard({ alert }: { alert: AlertNotification }) {
  const t = useT()
  const tone = alert.status === 'sent' ? 'text-success' : alert.status === 'failed' ? 'text-danger' : 'text-warning'
  return (
    <article className="glass rounded-2xl p-5">
      <div className="flex flex-wrap justify-between gap-2">
        <p className="font-display text-lg">{alert.subject}</p>
        <p className={`text-xs ${tone}`}>
          {t(`alerts.status.${alert.status}`)} · {new Date(alert.created_at).toLocaleString()}
        </p>
      </div>
      {alert.error ? <p className="text-xs text-danger mt-1">{alert.error}</p> : null}

      <p className="text-sm text-muted mt-4">{t('alerts.jobs')}</p>
      <ul className="mt-2 space-y-2">
        {alert.payload.jobs.map((job) => (
          <li key={`${job.title}-${job.company}`} className="text-sm flex flex-wrap justify-between gap-2 border-b border-border pb-2">
            <a href={job.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary">
              {job.title} · {job.company} · {job.location}
              {job.salary ? ` · ${job.salary}` : ''}
              {job.is_demo ? <span className="text-warning text-xs"> ({t('jobs.demoListing')})</span> : null}
            </a>
            <span className="text-primary">{job.match_score}%</span>
          </li>
        ))}
      </ul>

      <p className="text-sm text-muted mt-4">{t('alerts.portals')}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {alert.payload.portals.map((portal) => (
          <a
            key={portal.id}
            href={portal.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs hover:border-primary"
          >
            {portal.name} <ExternalLink className="size-3" aria-hidden />
          </a>
        ))}
      </div>

      {alert.payload.courses.length ? (
        <>
          <p className="text-sm text-muted mt-4">{t('alerts.courses')}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {alert.payload.courses.map((course) => (
              <li key={course.id}>
                <span className="text-muted">{course.skill}:</span>{' '}
                <a href={course.url} target="_blank" rel="noopener noreferrer" className="text-primary">
                  {course.title}
                </a>{' '}
                <span className="text-xs text-muted">({course.provider})</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {alert.payload.tip ? (
        <p className="text-sm mt-4">
          <span className="text-muted">{t('alerts.tip')}: </span>
          {alert.payload.tip}
        </p>
      ) : null}
    </article>
  )
}
