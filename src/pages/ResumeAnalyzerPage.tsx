import { Briefcase, FileText, LogIn, Target, Upload } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { TailorPanel } from '@/components/ai/TailorPanel'
import { ErrorState, LoadingState } from '@/components/common/ErrorState'
import { JDAnalysisView } from '@/components/jd/JDAnalysisView'
import { PageShell } from '@/components/layout/PageShell'
import { AnalysisDashboard } from '@/components/resume/AnalysisDashboard'
import { UploadDropzone } from '@/components/resume/UploadDropzone'
import { Button } from '@/components/ui/button'
import { DEFAULT_ROLE, TARGET_ROLES } from '@/data/roles'
import { useT } from '@/i18n'
import { analyzeAgainstJD, parseApiError, parseJdFile, updateSubscriberProfile } from '@/lib/api'
import { authEnabled } from '@/lib/supabase'
import { cn } from '@/lib/cn'
import { listAnalyses, saveAnalysis, saveResume, toHistory } from '@/services/history'
import { analyzeResume, getCourseRecommendations, getProjectResources, uploadResume } from '@/services/resume'
import { useAuthStore } from '@/store/auth'
import { usePrefsStore } from '@/store/prefs'
import { useSessionStore } from '@/store/session'
import type { CourseRecommendResponse, ProjectResourcesResponse } from '@/types'
import type { HistoryItem } from '@/types/ai'

export function ResumeAnalyzerPage() {
  const s = useSessionStore()
  const { resume, analysis, jdAnalysis, targetRole, mode, jdText, jdTitle, tailor } = s
  const user = useAuthStore((st) => st.user)
  const [file, setFile] = useState<File | null>(null)
  const [customRole, setCustomRole] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [jdBusy, setJdBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [courses, setCourses] = useState<CourseRecommendResponse | null>(null)
  const [projects, setProjects] = useState<ProjectResourcesResponse | null>(null)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const t = useT()
  const { subscriber, setSubscriber, lang } = usePrefsStore()

  const selectedRole = (TARGET_ROLES as readonly string[]).includes(targetRole) ? targetRole : DEFAULT_ROLE
  const role = customRole.trim() || selectedRole

  useEffect(() => {
    if (!user) {
      setHistory([])
      return
    }
    listAnalyses(6)
      .then((rows) => setHistory(toHistory(rows)))
      .catch(() => undefined)
  }, [user])

  const onJdFile = async (f: File) => {
    setJdBusy(true)
    try {
      const parsed = await parseJdFile(f)
      s.setJdText(parsed.text)
      toast.success(`Job description loaded from ${parsed.filename}`)
    } catch (err) {
      toast.error(parseApiError(err).message)
    } finally {
      setJdBusy(false)
    }
  }

  const handleAnalyze = async () => {
    setError(null)
    setCourses(null)
    setProjects(null)
    if (mode === 'jd' && jdText.trim().length < 80) {
      setError('Paste the full job description (or upload it as PDF/DOCX) first.')
      return
    }
    setBusy(true)
    try {
      let current = resume
      if (file) {
        setStatus(t('resume.extracting'))
        current = await uploadResume(file, () => undefined)
        s.setResume(current)
        setFile(null)
        toast.success(t('resume.parsed'))
      }
      if (!current) {
        setError(t('resume.uploadFirst'))
        return
      }

      let score = 0
      let target = role
      let matched: string[] = []
      let missing: string[] = []
      let components: Record<string, number> = {}
      let improvements: string[] = []

      if (mode === 'jd') {
        setStatus('Reading the job description and matching your resume…')
        const result = await analyzeAgainstJD({
          resume_text: current.text,
          jd_text: jdText,
          pages: current.pages,
          job_title: jdTitle || undefined,
        })
        s.setJdAnalysis(result)
        s.setTailor(null)
        ;({ score, matched_skills: matched, components, improvements } = result)
        target = result.job_title
        missing = [...result.missing_required, ...result.missing_preferred]
        setCourses(await getCourseRecommendations({ skills: result.missing_required.slice(0, 5) }).catch(() => null))
      } else {
        setStatus(t('resume.mapping'))
        const result = await analyzeResume(current.resume_id, role, current.text, current.pages)
        s.setAnalysis(result)
        s.setTailor(null)
        s.setTargetRole(role)
        ;({ score, matched_skills: matched, missing_skills: missing, improvements } = result)
        components = { ...result.components }
        target = result.target_role
        const [courseData, projectData] = await Promise.all([
          getCourseRecommendations({ skills: result.missing_skills.slice(0, 6) }).catch(() => null),
          getProjectResources(result.recommended_project_themes[0] || role).catch(() => null),
        ])
        setCourses(courseData)
        setProjects(projectData)
        if (subscriber) {
          updateSubscriberProfile(subscriber.id, {
            target_role: result.target_role,
            skills: result.extracted_skills,
            missing_skills: result.missing_skills,
            resume_score: result.score,
            top_tip: result.improvements[0],
            language: lang,
          })
            .then((profile) => setSubscriber(profile))
            .catch(() => undefined)
        }
      }

      if (user) {
        try {
          const resumeId = await saveResume({
            filename: current.filename,
            text: current.text,
            pages: current.pages,
            skills: current.extracted_skills,
          })
          await saveAnalysis({
            resume_id: resumeId,
            mode,
            target,
            jd_text: mode === 'jd' ? jdText.slice(0, 20000) : null,
            score,
            matched,
            missing,
            components,
            top_improvements: improvements.slice(0, 5),
          })
          const prev = history[0]
          toast.success(
            prev ? `Saved to My Progress · ${score - prev.score >= 0 ? '+' : ''}${score - prev.score} vs last analysis` : 'Saved to My Progress',
          )
          setHistory(toHistory(await listAnalyses(6)))
        } catch {
          toast.error('Analysis done, but saving to your account failed.')
        }
      }
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(false)
      setStatus('')
    }
  }

  const showJd = mode === 'jd' && jdAnalysis
  const showRole = mode === 'role' && analysis

  return (
    <PageShell>
      <p className="text-xs uppercase tracking-[0.28em] text-primary">{t('resume.kicker')}</p>
      <h1 className="font-display text-3xl sm:text-5xl mt-3">{t('resume.title')}</h1>
      <p className="mt-3 text-muted max-w-2xl">
        Upload your resume, paste the job you want, and get an explainable match rate, line-by-line feedback and AI rewrites tailored to that job.
      </p>

      {authEnabled && !user ? (
        <Link
          to="/login"
          className="mt-5 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm hover:bg-primary/20 transition"
        >
          <LogIn className="size-4" aria-hidden /> Log in to save resumes and track your score over time
        </Link>
      ) : null}

      {/* Mode switch */}
      <div className="mt-8 inline-flex rounded-full bg-white/5 p-1 border border-border" role="tablist" aria-label="Analysis mode">
        {(
          [
            { id: 'jd', label: 'Match a job description', icon: Briefcase },
            { id: 'role', label: 'Target role', icon: Target },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => s.setMode(m.id)}
            className={cn(
              'relative rounded-full px-4 py-2 text-sm inline-flex items-center gap-2 cursor-pointer transition',
              mode === m.id ? 'text-bg' : 'text-muted hover:text-foreground',
            )}
          >
            {mode === m.id ? (
              <motion.span layoutId="mode-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
            ) : null}
            <m.icon className="size-4 relative" aria-hidden />
            <span className="relative">{m.label}</span>
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <StepLabel n={1} text="Your resume" />
          <UploadDropzone
            file={file}
            onFile={setFile}
            status={resume && !file ? `${t('resume.lastUpload')}: ${resume.filename} — upload a new version anytime` : status}
          />
        </div>

        <div>
          <StepLabel n={2} text={mode === 'jd' ? 'The job you want' : 'Your target role'} />
          <AnimatePresence mode="wait">
            {mode === 'jd' ? (
              <motion.div
                key="jd"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                className="glass rounded-3xl p-5 space-y-3"
              >
                <input
                  className="w-full rounded-xl bg-bg border border-border px-3 py-2 text-sm"
                  placeholder="Job title (optional), e.g. Junior Data Scientist — Flipkart"
                  value={jdTitle}
                  onChange={(e) => s.setJdTitle(e.target.value)}
                  aria-label="Job title"
                />
                <textarea
                  className="w-full min-h-44 rounded-xl bg-bg border border-border p-3 text-sm"
                  placeholder="Paste the full job description here — responsibilities, requirements, nice-to-haves…"
                  value={jdText}
                  onChange={(e) => s.setJdText(e.target.value)}
                  aria-label="Job description"
                  data-lenis-prevent
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <label className="inline-flex items-center gap-2 cursor-pointer hover:text-foreground">
                    <Upload className="size-3.5" aria-hidden />
                    {jdBusy ? 'Reading file…' : 'or upload JD (PDF/DOCX)'}
                    <input
                      type="file"
                      className="sr-only"
                      accept=".pdf,.docx"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) void onJdFile(f)
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <span>{jdText.trim().split(/\s+/).filter(Boolean).length} words</span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="role"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                className="glass rounded-3xl p-5 space-y-3"
              >
                <select
                  id="role"
                  aria-label={t('resume.role')}
                  className="w-full rounded-xl bg-bg border border-border px-3 py-2"
                  value={selectedRole}
                  onChange={(e) => {
                    s.setTargetRole(e.target.value)
                    setCustomRole('')
                  }}
                >
                  {TARGET_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <input
                  className="w-full rounded-xl bg-bg border border-border px-3 py-2"
                  placeholder={t('resume.customRole')}
                  value={customRole}
                  onChange={(e) => setCustomRole(e.target.value)}
                  aria-label="Custom target role"
                />
                <p className="text-xs text-muted">Tip: for real applications, “Match a job description” gives far more precise feedback.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Button size="lg" className="mt-6 w-full sm:w-auto" onClick={() => void handleAnalyze()} disabled={busy}>
        <FileText className="size-4" aria-hidden />
        {mode === 'jd' ? 'Analyse my resume for this job' : t('resume.analyze')}
      </Button>

      {busy ? <LoadingState className="mt-8" title={status || 'Working…'} detail="First request may take ~30s while the server wakes up." /> : null}
      {error ? (
        <div className="mt-8">
          <ErrorState message={error} onRetry={() => void handleAnalyze()} />
        </div>
      ) : null}

      {showJd && resume ? (
        <>
          <JDAnalysisView analysis={jdAnalysis} />
          <TailorPanel
            resumeText={resume.text}
            jdText={jdText}
            target={jdAnalysis.job_title}
            analysis={jdAnalysis}
            history={history}
            result={tailor}
            onResult={s.setTailor}
          />
          {courses?.recommendations?.length ? <AnalysisCourses courses={courses} /> : null}
        </>
      ) : null}

      {showRole && resume ? (
        <>
          <AnalysisDashboard analysis={analysis} courses={courses} projects={projects} />
          <TailorPanel
            resumeText={resume.text}
            jdText={null}
            target={analysis.target_role}
            analysis={analysis}
            history={history}
            result={tailor}
            onResult={s.setTailor}
          />
        </>
      ) : null}
    </PageShell>
  )
}

function StepLabel({ n, text }: { n: number; text: string }) {
  return (
    <p className="mb-2 flex items-center gap-2 text-sm text-muted">
      <span className="grid size-6 place-items-center rounded-full bg-primary/15 text-primary text-xs font-display">{n}</span>
      {text}
    </p>
  )
}

function AnalysisCourses({ courses }: { courses: CourseRecommendResponse }) {
  return (
    <div className="mt-6 glass rounded-3xl p-6">
      <h3 className="font-display text-lg">Courses to close your must-have gaps</h3>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {courses.recommendations.slice(0, 4).map((rec) => (
          <div key={rec.skill} className="rounded-2xl bg-white/5 p-4">
            <p className="font-medium text-primary">{rec.skill}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {rec.courses.slice(0, 2).map((c) => (
                <li key={c.id}>
                  <a href={c.url} target="_blank" rel="noreferrer" className="hover:text-primary underline-offset-2 hover:underline">
                    {c.title}
                  </a>{' '}
                  <span className="text-xs text-muted">· {c.provider}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
