import { ChevronLeft, ChevronRight, Eye, EyeOff, Loader2, Sparkles, Upload, Video, VideoOff } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ErrorState, LoadingState } from '@/components/common/ErrorState'
import { Chip } from '@/components/jd/JDAnalysisView'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { INTERVIEW_ROLES } from '@/data/roles'
import { useT } from '@/i18n'
import { cn } from '@/lib/cn'
import {
  aiEvaluateAnswer,
  evaluateInterviewAnswer,
  getInterviewQuestions,
  getJDQuestions,
  parseApiError,
  parseJdFile,
} from '@/lib/api'
import { useSessionStore } from '@/store/session'
import type { InterviewEvaluateResponse, InterviewQuestion } from '@/types'
import type { AIEvaluation, JDQuestion } from '@/types/ai'

type Mode = 'jd' | 'bank'

const TYPE_TONE: Record<string, 'ok' | 'warn' | 'bad' | 'neutral'> = {
  technical: 'ok',
  resume: 'warn',
  behavioural: 'neutral',
  hr: 'neutral',
}

export function InterviewPrepPage() {
  const [mode, setMode] = useState<Mode>('jd')
  return (
    <PageShell>
      <p className="text-xs uppercase tracking-[0.28em] text-primary">Interview simulator</p>
      <h1 className="font-display text-3xl sm:text-5xl mt-3">Practise for the exact job you want.</h1>
      <p className="text-muted mt-2 text-sm max-w-2xl">
        Paste or upload a job description and Gemini builds the questions a recruiter would ask — technical, resume deep-dives, behavioural and HR. Type your answer, get scored, and see a model answer.
      </p>

      <div className="mt-8 inline-flex rounded-full bg-white/5 p-1 border border-border" role="tablist" aria-label="Question source">
        {(
          [
            { id: 'jd', label: 'From a job description (AI)' },
            { id: 'bank', label: 'Question bank by role' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => setMode(m.id)}
            className={cn('relative rounded-full px-4 py-2 text-sm cursor-pointer', mode === m.id ? 'text-bg' : 'text-muted hover:text-foreground')}
          >
            {mode === m.id ? <motion.span layoutId="iv-pill" className="absolute inset-0 rounded-full bg-primary" /> : null}
            <span className="relative">{m.label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={mode} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
          {mode === 'jd' ? <JDPractice /> : <BankPractice />}
        </motion.div>
      </AnimatePresence>
    </PageShell>
  )
}

function JDPractice() {
  const { jdText, setJdText, resume } = useSessionStore()
  const [difficulty, setDifficulty] = useState('medium')
  const [count, setCount] = useState(8)
  const [questions, setQuestions] = useState<JDQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [results, setResults] = useState<Record<number, AIEvaluation>>({})
  const [showPoints, setShowPoints] = useState(false)
  const [busy, setBusy] = useState<'gen' | 'eval' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const generate = async () => {
    if (jdText.trim().length < 80) {
      setError('Paste the full job description first (or upload it).')
      return
    }
    setBusy('gen')
    setError(null)
    try {
      const data = await getJDQuestions({ jd_text: jdText, resume_text: resume?.text ?? null, count, difficulty })
      setQuestions(data.questions)
      setIndex(0)
      setAnswers({})
      setResults({})
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(null)
    }
  }

  const q = questions[index]
  const answer = answers[index] ?? ''
  const result = results[index]

  const evaluate = async () => {
    if (!q) return
    setBusy('eval')
    setError(null)
    try {
      const data = await aiEvaluateAnswer({ question: q.question, answer, jd_text: jdText, answer_points: q.answer_points })
      setResults((r) => ({ ...r, [index]: data }))
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(null)
    }
  }

  const onFile = async (f: File) => {
    try {
      const parsed = await parseJdFile(f)
      setJdText(parsed.text)
      toast.success('Job description loaded')
    } catch (err) {
      toast.error(parseApiError(err).message)
    }
  }

  const answered = Object.keys(results).length
  const avg = answered ? Math.round(Object.values(results).reduce((s, r) => s + r.score, 0) / answered) : null

  return (
    <div className="mt-6 space-y-6">
      <div className="glass rounded-3xl p-5 grid gap-4 lg:grid-cols-[1fr_auto]">
        <div>
          <textarea
            className="w-full min-h-32 rounded-xl bg-bg border border-border p-3 text-sm"
            placeholder="Paste the job description… (already filled if you analysed one on the Resume page)"
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            aria-label="Job description"
            data-lenis-prevent
          />
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted">
            <label className="inline-flex items-center gap-2 cursor-pointer hover:text-foreground">
              <Upload className="size-3.5" aria-hidden /> Upload JD (PDF/DOCX)
              <input
                type="file"
                accept=".pdf,.docx"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void onFile(f)
                  e.target.value = ''
                }}
              />
            </label>
            <span>{resume ? `Using your resume: ${resume.filename}` : 'Tip: upload a resume first for project-specific questions'}</span>
          </div>
        </div>
        <div className="flex flex-col gap-3 lg:w-52">
          <label className="text-xs text-muted">
            Difficulty
            <select className="mt-1 w-full rounded-xl bg-bg border border-border px-3 py-2 text-sm text-foreground" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </label>
          <label className="text-xs text-muted">
            Questions
            <select className="mt-1 w-full rounded-xl bg-bg border border-border px-3 py-2 text-sm text-foreground" value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[5, 8, 10, 12].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <Button onClick={() => void generate()} disabled={busy !== null}>
            {busy === 'gen' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
            {questions.length ? 'Regenerate' : 'Generate questions'}
          </Button>
        </div>
      </div>

      {busy === 'gen' ? <LoadingState title="Gemini is reading the JD and writing questions…" /> : null}
      {error ? <ErrorState message={error} /> : null}

      {q ? (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <ol className="glass rounded-3xl p-3 space-y-1 h-fit max-h-[70vh] overflow-y-auto" data-lenis-prevent>
            {questions.map((item, i) => (
              <li key={i}>
                <button
                  onClick={() => {
                    setIndex(i)
                    setShowPoints(false)
                  }}
                  className={cn(
                    'w-full text-left rounded-2xl px-3 py-2 text-sm cursor-pointer transition',
                    i === index ? 'bg-primary/15 text-foreground' : 'text-muted hover:bg-white/5',
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-xs">Q{i + 1} · {item.type}</span>
                    {results[i] ? <span className="text-xs text-primary">{results[i].score}</span> : null}
                  </span>
                  <span className="line-clamp-2 mt-0.5">{item.question}</span>
                </button>
              </li>
            ))}
            {avg !== null ? (
              <li className="px-3 pt-2 text-xs text-muted border-t border-border mt-2">
                Average: <span className="text-primary font-display text-sm">{avg}</span> over {answered} answer(s)
              </li>
            ) : null}
          </ol>

          <AnimatePresence mode="wait">
            <motion.div key={index} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
              <div className="glass rounded-3xl p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tone={TYPE_TONE[q.type] ?? 'neutral'}>{q.type}</Chip>
                  {q.skill ? <Chip tone="neutral">{q.skill}</Chip> : null}
                  <span className="ml-auto text-xs text-muted">
                    {index + 1} / {questions.length}
                  </span>
                </div>
                <p className="font-display text-xl sm:text-2xl mt-3">{q.question}</p>
                {q.why_asked ? <p className="text-sm text-muted mt-2">Why they ask: {q.why_asked}</p> : null}
                <button className="mt-3 text-xs text-primary inline-flex items-center gap-1 cursor-pointer" onClick={() => setShowPoints((v) => !v)}>
                  {showPoints ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  {showPoints ? 'Hide' : 'Show'} what a strong answer covers
                </button>
                {showPoints ? (
                  <ul className="mt-2 text-sm list-disc pl-5 space-y-1 text-muted">
                    {q.answer_points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                ) : null}
                <textarea
                  className="mt-4 w-full min-h-40 rounded-xl bg-bg border border-border p-3 text-sm"
                  value={answer}
                  onChange={(e) => setAnswers((a) => ({ ...a, [index]: e.target.value }))}
                  aria-label="Your answer"
                  placeholder="Type your answer as you'd say it. For behavioural questions use STAR: Situation, Task, Action, Result."
                  data-lenis-prevent
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={() => void evaluate()} disabled={busy !== null || answer.trim().length < 15}>
                    {busy === 'eval' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
                    Evaluate my answer
                  </Button>
                  <Button variant="secondary" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
                    <ChevronLeft className="size-4" /> Prev
                  </Button>
                  <Button variant="secondary" onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))} disabled={index === questions.length - 1}>
                    Next <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>

              {result ? <AIResult result={result} /> : null}
            </motion.div>
          </AnimatePresence>
        </div>
      ) : null}
    </div>
  )
}

function AIResult({ result }: { result: AIEvaluation }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-3xl p-6">
      <div className="flex flex-wrap items-end gap-4">
        <p className="font-display text-5xl text-primary">{result.score}</p>
        <p className="text-muted pb-2">{result.verdict}</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-x-6">
        <Bar label="Technical accuracy" value={result.technical_accuracy} />
        <Bar label="Structure" value={result.structure} />
        <Bar label="Communication" value={result.communication} />
        <Bar label="Relevance to JD" value={result.relevance_to_jd} />
      </div>
      <div className="grid md:grid-cols-2 gap-4 mt-6 text-sm">
        <List title="Strengths" items={result.strengths} tone="text-success" />
        <List title="Gaps" items={result.gaps} tone="text-warning" />
      </div>
      {result.improved_answer ? (
        <div className="mt-6">
          <p className="text-xs uppercase tracking-wider text-muted">Model answer</p>
          <p className="mt-2 rounded-2xl bg-white/5 p-4 text-sm leading-relaxed">{result.improved_answer}</p>
        </div>
      ) : null}
      {result.follow_up_question ? (
        <p className="mt-4 text-sm">
          <span className="text-muted">Likely follow-up: </span>
          {result.follow_up_question}
        </p>
      ) : null}
    </motion.div>
  )
}

function BankPractice() {
  const t = useT()
  const [role, setRole] = useState('Data Scientist')
  const [difficulty, setDifficulty] = useState('medium')
  const [questions, setQuestions] = useState<InterviewQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState<InterviewEvaluateResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [camError, setCamError] = useState<string | null>(null)
  const [live, setLive] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    let active = true
    const run = async () => {
      setBusy(true)
      setError(null)
      setResult(null)
      try {
        const data = await getInterviewQuestions(role, difficulty)
        if (!active) return
        setQuestions(data.questions)
        setIndex(0)
        setAnswer('')
      } catch (err) {
        if (active) setError(parseApiError(err).message)
      } finally {
        if (active) setBusy(false)
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [role, difficulty])

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop())
    },
    [],
  )

  const toggleCam = async () => {
    if (live) {
      streamRef.current?.getTracks().forEach((tr) => tr.stop())
      streamRef.current = null
      setLive(false)
      return
    }
    setCamError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
      setLive(true)
    } catch {
      setCamError('Camera or microphone permission denied. You can still type an answer.')
    }
  }

  const question = questions[index]

  const evaluate = async () => {
    if (!question) return
    setBusy(true)
    setError(null)
    try {
      setResult(await evaluateInterviewAnswer({ role, question: question.question, answer }))
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-6">
      <div className="grid md:grid-cols-2 gap-3">
        <label className="text-sm">
          {t('interview.role')}
          <select className="mt-1 w-full rounded-xl bg-bg border border-border px-3 py-2" value={role} onChange={(e) => setRole(e.target.value)}>
            {INTERVIEW_ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Difficulty
          <select className="mt-1 w-full rounded-xl bg-bg border border-border px-3 py-2" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
      </div>

      <div className="mt-6 grid lg:grid-cols-2 gap-4">
        <div className="glass rounded-3xl p-5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              Question {questions.length ? index + 1 : 0} / {questions.length}
            </span>
            <span className="flex gap-1">
              <button className="cursor-pointer hover:text-foreground disabled:opacity-30" disabled={index === 0} onClick={() => { setIndex((i) => i - 1); setResult(null); setAnswer('') }} aria-label="Previous question">
                <ChevronLeft className="size-4" />
              </button>
              <button className="cursor-pointer hover:text-foreground disabled:opacity-30" disabled={index >= questions.length - 1} onClick={() => { setIndex((i) => i + 1); setResult(null); setAnswer('') }} aria-label="Next question">
                <ChevronRight className="size-4" />
              </button>
            </span>
          </div>
          <p className="font-display text-xl mt-2">{question?.question || '—'}</p>
          <textarea
            className="mt-4 w-full min-h-40 rounded-xl bg-bg border border-border p-3"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            aria-label="Your answer"
            placeholder="Answer in complete sentences. Mention tools and structure."
            data-lenis-prevent
          />
          <Button className="mt-3" onClick={() => void evaluate()} disabled={busy || !answer.trim()}>
            Analyze Answer
          </Button>
        </div>
        <div className="glass rounded-3xl p-5">
          <p className="text-xs text-muted">Camera preview (optional — nothing is recorded or analysed)</p>
          <video ref={videoRef} autoPlay muted playsInline className="mt-3 w-full rounded-2xl bg-black aspect-video" />
          <Button variant="secondary" className="mt-3" onClick={() => void toggleCam()}>
            {live ? <VideoOff className="size-4" /> : <Video className="size-4" />}
            {live ? 'Stop camera' : 'Start camera'}
          </Button>
          {camError ? <p className="text-sm text-warning mt-2">{camError}</p> : null}
        </div>
      </div>

      {busy ? <LoadingState className="mt-8" title="Working…" /> : null}
      {error ? (
        <div className="mt-8">
          <ErrorState message={error} />
        </div>
      ) : null}

      {result ? (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-8 glass rounded-3xl p-6">
          <p className="font-display text-4xl text-primary">{result.score}</p>
          <Bar label="Technical Relevance" value={result.technical_relevance} />
          <Bar label="Keyword Coverage" value={result.keyword_coverage} />
          <Bar label="Structure" value={result.structure_score} />
          <div className="grid md:grid-cols-3 gap-4 mt-6 text-sm">
            <List title="Strengths" items={result.strengths} />
            <List title="Missing concepts" items={result.missing_keywords} />
            <List title="Suggestions" items={result.suggestions} />
          </div>
        </motion.div>
      ) : null}
    </div>
  )
}

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div className="mt-4">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-primary">{value}%</span>
      </div>
      <div className="h-2 rounded-full bg-white/10 mt-1 overflow-hidden">
        <motion.div className="h-full bg-gradient-to-r from-primary to-secondary" initial={{ width: 0 }} animate={{ width: `${value}%` }} transition={{ duration: 0.8 }} />
      </div>
    </div>
  )
}

function List({ title, items, tone = 'text-muted' }: { title: string; items: string[]; tone?: string }) {
  return (
    <div>
      <p className={cn('text-xs uppercase', tone)}>{title}</p>
      <ul className="mt-2 space-y-1">
        {items.map((item) => (
          <li key={item}>• {item}</li>
        ))}
      </ul>
    </div>
  )
}
