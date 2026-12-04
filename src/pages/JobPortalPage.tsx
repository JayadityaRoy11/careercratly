import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/common/ErrorState'
import { PageShell } from '@/components/layout/PageShell'
import { DEFAULT_ROLE, EMPLOYMENT_TYPES, LOCATIONS, TARGET_ROLES, WORK_MODES } from '@/data/roles'
import { useT } from '@/i18n'
import { getPortalLinks, parseApiError, updateSubscriberProfile } from '@/lib/api'
import { getJobSources, matchJobsToResume, searchJobs } from '@/services/jobs'
import { usePrefsStore } from '@/store/prefs'
import { useSessionStore } from '@/store/session'
import type { JobListing, MatchedJob, PortalLink, ProviderStatus } from '@/types'

const SOURCE_LABELS: Record<string, string> = {
  mock: 'Demo Jobs',
  adzuna: 'Adzuna India (live)',
  linkedin: 'LinkedIn API',
  naukri: 'Naukri API',
}

export function JobPortalPage() {
  const resume = useSessionStore((s) => s.resume)
  const analysedRole = useSessionStore((s) => s.analysis?.target_role)
  const { subscriber, setSubscriber } = usePrefsStore()
  const t = useT()
  const [role, setRole] = useState('')
  const [portals, setPortals] = useState<PortalLink[]>([])
  const [location, setLocation] = useState('')
  const [workMode, setWorkMode] = useState('')
  const [employment, setEmployment] = useState('')
  const [experience, setExperience] = useState('')
  const [source, setSource] = useState('all')
  const [items, setItems] = useState<(JobListing | MatchedJob)[]>([])
  const [sources, setSources] = useState<ProviderStatus[]>([])
  const [matched, setMatched] = useState(false)
  const [phase, setPhase] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const filters = useMemo(
    () => ({
      role: role || undefined,
      location: location || undefined,
      work_mode: workMode || undefined,
      employment_type: employment || undefined,
      experience_level: experience || undefined,
      source: source === 'all' ? undefined : source,
    }),
    [role, location, workMode, employment, experience, source],
  )

  const portalRole = role || analysedRole || DEFAULT_ROLE

  useEffect(() => {
    let ignore = false
    getPortalLinks({ role: portalRole, location, employment_type: employment })
      .then((data) => {
        if (!ignore) setPortals(data.items)
      })
      .catch(() => {
        if (!ignore) setPortals([])
      })
    return () => {
      ignore = true
    }
  }, [portalRole, location, employment])

  const rememberSearch = () => {
    if (!subscriber) return
    updateSubscriberProfile(subscriber.id, {
      target_role: role || subscriber.target_role || undefined,
      location: location || undefined,
      employment_type: employment || undefined,
    })
      .then(setSubscriber)
      .catch(() => undefined)
  }

  const load = async () => {
    rememberSearch()
    setBusy(true)
    setError(null)
    setMatched(false)
    setPhase('Searching across connected sources...')
    try {
      const [data, status] = await Promise.all([searchJobs(filters), getJobSources()])
      setItems(data.items)
      setSources(status.sources)
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(false)
      setPhase('')
    }
  }

  useEffect(() => {
    let ignore = false
    const boot = async () => {
      setBusy(true)
      setPhase('Searching across connected sources...')
      try {
        const [data, status] = await Promise.all([searchJobs({}), getJobSources()])
        if (ignore) return
        setItems(data.items)
        setSources(status.sources)
      } catch (err) {
        if (!ignore) setError(parseApiError(err).message)
      } finally {
        if (!ignore) {
          setBusy(false)
          setPhase('')
        }
      }
    }
    void boot()
    return () => {
      ignore = true
    }
  }, [])

  const onMatch = async () => {
    if (!resume) return
    rememberSearch()
    setBusy(true)
    setError(null)
    setPhase('Matching opportunities to your profile...')
    try {
      const data = await matchJobsToResume(resume.resume_id, filters)
      setItems(data.items)
      setMatched(true)
      if (data.sources) setSources(data.sources)
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(false)
      setPhase('')
    }
  }

  const selectedUnavailable =
    source !== 'all' &&
    source !== 'mock' &&
    sources.find((row) => row.provider === source)?.status === 'not_configured'

  return (
    <PageShell>
      <p className="text-xs uppercase tracking-[0.28em] text-primary">{t('jobs.kicker')}</p>
      <h1 className="font-display text-3xl sm:text-6xl mt-3">{t('jobs.title')}</h1>
      <p className="text-muted mt-3 max-w-2xl">{t('jobs.sub')}</p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Select
          label={t('jobs.role')}
          value={role}
          onChange={setRole}
          options={['', ...TARGET_ROLES]}
          labels={{ '': t('jobs.any') }}
        />
        <Select label={t('jobs.location')} value={location} onChange={setLocation} options={['', ...LOCATIONS]} labels={{ '': 'India' }} />
        <Select
          label={t('jobs.employment')}
          value={employment}
          onChange={setEmployment}
          options={['', ...EMPLOYMENT_TYPES.map((e) => e.value)]}
          labels={{ '': t('jobs.any'), internship: 'Internship', full_time: 'Full-time', part_time: 'Part-time' }}
        />
        <Select
          label={t('jobs.workMode')}
          value={workMode}
          onChange={setWorkMode}
          options={['', ...WORK_MODES.map((w) => w.value)]}
          labels={{ '': t('jobs.any'), remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' }}
        />
      </div>

      <section className="mt-8 glass rounded-3xl p-5 sm:p-6" aria-labelledby="portals-title">
        <h2 id="portals-title" className="font-display text-xl sm:text-2xl">
          {t('jobs.portalsTitle')}
        </h2>
        <p className="text-sm text-muted mt-1">
          {t('jobs.portalsSub')} <span className="text-foreground">“{portalRole}{employment === 'internship' ? ' intern' : ''}” · {location || 'India'}</span>
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {portals.map((portal) => (
            <a
              key={portal.id}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-2xl border border-border p-4 hover:border-primary hover:-translate-y-0.5 transition min-h-11"
            >
              <p className="font-display flex items-center gap-1.5">
                {portal.name} <ExternalLink className="size-3.5 text-primary" aria-hidden />
              </p>
              <p className="text-xs text-muted mt-1">{portal.best_for}</p>
            </a>
          ))}
        </div>
      </section>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {sources.map((row) => (
          <div key={row.provider} className="glass rounded-2xl p-4 text-sm">
            <p className="font-display">{SOURCE_LABELS[row.provider] || row.provider}</p>
            <p className={row.live ? 'text-success' : row.status === 'demo' ? 'text-warning' : 'text-muted'}>
              {row.live ? t('jobs.connected') : row.status === 'demo' ? 'Demo' : t('jobs.notConfigured')}
            </p>
            <p className="text-xs text-muted mt-1">{row.message}</p>
          </div>
        ))}
      </div>

      <fieldset className="mt-6">
        <legend className="text-sm text-muted mb-2">{t('jobs.sources')}</legend>
        <div className="flex flex-wrap gap-2">
          {[
            ['all', t('jobs.allSources')],
            ['adzuna', SOURCE_LABELS.adzuna],
            ['linkedin', SOURCE_LABELS.linkedin],
            ['naukri', SOURCE_LABELS.naukri],
            ['mock', t('jobs.demo')],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setSource(value)}
              className={`rounded-full px-4 py-2 text-sm min-h-11 cursor-pointer ${
                source === value ? 'bg-primary text-bg' : 'bg-white/5'
              }`}
            >
              {label}
              {value !== 'all' && value !== 'mock' && sources.find((s) => s.provider === value)?.status === 'not_configured'
                ? ` · ${t('jobs.unavailable')}`
                : ''}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-56">
          <Select
            label={t('jobs.experience')}
            value={experience}
            onChange={setExperience}
            options={['', 'internship', 'entry', 'mid']}
            labels={{ '': t('jobs.any'), internship: 'Internship', entry: 'Entry / Fresher', mid: 'Mid' }}
          />
        </div>
        <Button onClick={() => void load()} disabled={busy}>
          {t('jobs.apply')}
        </Button>
        <Button variant="secondary" onClick={() => void onMatch()} disabled={busy || !resume}>
          {t('jobs.match')}
        </Button>
        {!resume ? (
          <Link to="/resume-analyzer" className="text-sm text-primary self-center min-h-11 inline-flex items-center">
            {t('jobs.uploadFirst')}
          </Link>
        ) : null}
      </div>

      {busy ? (
        <div className="mt-8 space-y-4">
          <LoadingState title={phase || 'Searching...'} />
          {[0, 1, 2].map((i) => (
            <div key={i} className="glass rounded-2xl p-5 animate-pulse">
              <div className="h-5 w-1/3 rounded bg-white/10" />
              <div className="h-3 w-2/3 rounded bg-white/10 mt-3" />
              <div className="h-16 rounded bg-white/5 mt-4" />
            </div>
          ))}
        </div>
      ) : null}
      {error ? (
        <div className="mt-8">
          <ErrorState message={error} onRetry={() => void load()} />
        </div>
      ) : null}
      {selectedUnavailable ? (
        <p className="mt-6 text-sm text-muted">
          {sources.find((row) => row.provider === source)?.message} {t('jobs.noneSub')}
        </p>
      ) : null}
      {!busy && !error && items.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={t('jobs.none')} message={t('jobs.noneSub')} />
        </div>
      ) : null}

      <div className="mt-8 grid gap-4">
        {items.map((job) => (
          <article key={job.id} className="glass rounded-2xl p-5">
            <div className="flex flex-wrap justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-xl">{job.title}</h2>
                <p className="text-sm text-muted break-words">
                  {job.company} · {job.location} · {job.work_mode} · {job.employment_type.replace('_', ' ')}
                </p>
                <p className="text-xs mt-1 text-warning">
                  {job.is_demo || job.source === 'mock' ? t('jobs.demoListing') : SOURCE_LABELS[job.source] || job.source}
                </p>
                {job.salary ? <p className="text-sm mt-1 text-success">{job.salary}</p> : null}
              </div>
              {'match_score' in job ? (
                <p className="text-primary font-display text-2xl">
                  {job.match_score}% {t('jobs.resumeMatch')}
                </p>
              ) : null}
            </div>
            <p className="text-sm mt-3 text-muted">{job.description}</p>
            <p className="text-xs text-muted mt-2">
              {t('jobs.posted')} {job.posted_date || 'n/a'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {job.skills.map((s) => (
                <span key={s} className="text-xs border border-border rounded-full px-2 py-1">
                  {s}
                </span>
              ))}
            </div>
            {matched && 'matched_skills' in job ? (
              <p className="text-xs mt-3 text-success">Matched: {job.matched_skills.join(', ') || '—'}</p>
            ) : null}
            {matched && 'missing_skills' in job ? (
              <p className="text-xs text-danger">Missing: {job.missing_skills.join(', ') || '—'}</p>
            ) : null}
            <a
              className="inline-flex items-center gap-1 mt-4 text-sm text-primary min-h-11"
              href={job.external_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {job.is_demo || job.source === 'mock' ? t('jobs.view') : 'View Job'} <ExternalLink className="size-3.5" />
            </a>
          </article>
        ))}
      </div>
    </PageShell>
  )
}

function Select({
  label,
  value,
  onChange,
  options,
  labels,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: string[]
  labels?: Record<string, string>
}) {
  return (
    <label className="text-sm text-muted">
      {label}
      <select
        className="mt-1 w-full rounded-xl bg-bg border border-border px-3 py-2 text-foreground min-h-11"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {labels?.[opt] ?? (opt || 'Any')}
          </option>
        ))}
      </select>
    </label>
  )
}
