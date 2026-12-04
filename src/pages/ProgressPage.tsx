import { FileText, Loader2, RotateCcw, Trash2, TrendingDown, TrendingUp } from 'lucide-react'
import { motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Card, Chip } from '@/components/jd/JDAnalysisView'
import { PageShell } from '@/components/layout/PageShell'
import { Button } from '@/components/ui/button'
import { authEnabled } from '@/lib/supabase'
import { deleteResume, listAnalyses, listResumes, type SavedAnalysis, type SavedResume } from '@/services/history'
import { displayName, useAuthStore } from '@/store/auth'
import { useSessionStore } from '@/store/session'

export function ProgressPage() {
  const { user, ready } = useAuthStore()
  const [analyses, setAnalyses] = useState<SavedAnalysis[]>([])
  const [resumes, setResumes] = useState<SavedResume[]>([])
  const [loading, setLoading] = useState(true)
  const session = useSessionStore()
  const navigate = useNavigate()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [a, r] = await Promise.all([listAnalyses(50), listResumes()])
      setAnalyses(a)
      setResumes(r)
    } catch {
      toast.error('Could not load your history.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) void load()
  }, [user, load])

  const insights = useMemo(() => buildInsights(analyses), [analyses])

  if (!authEnabled) return <Navigate to="/" replace />
  if (ready && !user) return <Navigate to="/login" replace />

  const reuse = (r: SavedResume) => {
    session.setResume({
      resume_id: r.id,
      filename: r.filename,
      file_type: r.filename.toLowerCase().endsWith('.docx') ? 'docx' : 'pdf',
      text: r.text,
      pages: r.pages ?? 1,
      metadata: {},
      extracted_skills: r.skills,
    })
    toast.success(`Loaded ${r.filename}`)
    navigate('/resume-analyzer')
  }

  const remove = async (r: SavedResume) => {
    if (!window.confirm(`Delete ${r.filename}? Its analyses stay in your history.`)) return
    await deleteResume(r.id).catch(() => toast.error('Delete failed'))
    void load()
  }

  return (
    <PageShell>
      <p className="text-xs uppercase tracking-[0.28em] text-primary">My progress</p>
      <h1 className="font-display text-3xl sm:text-5xl mt-3">Hi {displayName(user)} 👋</h1>
      <p className="text-muted mt-2">Every analysis you run is saved here, so you can see your resume getting stronger.</p>

      {loading ? (
        <div className="mt-10 flex items-center gap-2 text-muted">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your history…
        </div>
      ) : !analyses.length ? (
        <Card className="mt-10 text-center">
          <p className="font-display text-xl">No analyses yet</p>
          <p className="text-muted mt-2">Run your first analysis — it will appear here automatically.</p>
          <Link to="/resume-analyzer">
            <Button className="mt-4">Analyse my resume</Button>
          </Link>
        </Card>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat i={0} label="Analyses run" value={String(analyses.length)} />
            <Stat i={1} label="Latest score" value={`${analyses[0].score}%`} />
            <Stat i={2} label="Best score" value={`${insights.best}%`} />
            <Stat
              i={3}
              label="Change since first"
              value={`${insights.delta >= 0 ? '+' : ''}${insights.delta}`}
              icon={insights.delta >= 0 ? <TrendingUp className="size-5 text-success" /> : <TrendingDown className="size-5 text-danger" />}
            />
          </div>

          <Card className="mt-6" i={1}>
            <h2 className="font-display text-lg">Score trend</h2>
            <p className="text-xs text-muted">Oldest → newest. Hover a point for details.</p>
            <TrendChart rows={[...analyses].reverse()} />
          </Card>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card i={2}>
              <h2 className="font-display text-lg">Personalised insight</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {insights.notes.map((n) => (
                  <li key={n}>• {n}</li>
                ))}
              </ul>
              {insights.recurring.length ? (
                <>
                  <p className="mt-4 text-xs uppercase tracking-wider text-muted">Skills you keep missing</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {insights.recurring.map(([skill, count]) => (
                      <Chip key={skill} tone="warn">
                        {skill} ×{count}
                      </Chip>
                    ))}
                  </div>
                </>
              ) : null}
              {insights.fixed.length ? (
                <>
                  <p className="mt-4 text-xs uppercase tracking-wider text-muted">Gaps you've closed 🎉</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {insights.fixed.map((skill) => (
                      <Chip key={skill} tone="ok">
                        {skill}
                      </Chip>
                    ))}
                  </div>
                </>
              ) : null}
            </Card>

            <Card i={3}>
              <h2 className="font-display text-lg">Saved resumes</h2>
              <ul className="mt-3 space-y-2">
                {resumes.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-white/5 px-3 py-2 text-sm">
                    <FileText className="size-4 text-primary shrink-0" aria-hidden />
                    <div className="flex-1 min-w-0">
                      <p className="truncate">{r.filename}</p>
                      <p className="text-xs text-muted">{new Date(r.created_at).toLocaleString()}</p>
                    </div>
                    <button className="text-muted hover:text-primary cursor-pointer" aria-label={`Re-analyse ${r.filename}`} onClick={() => reuse(r)}>
                      <RotateCcw className="size-4" />
                    </button>
                    <button className="text-muted hover:text-danger cursor-pointer" aria-label={`Delete ${r.filename}`} onClick={() => void remove(r)}>
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card className="mt-6" i={4}>
            <h2 className="font-display text-lg">History</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted text-left">
                  <tr>
                    <th className="py-2 pr-3 font-normal">Date</th>
                    <th className="py-2 pr-3 font-normal">Against</th>
                    <th className="py-2 pr-3 font-normal">Score</th>
                    <th className="py-2 pr-3 font-normal">Change</th>
                    <th className="py-2 font-normal">Top gaps</th>
                  </tr>
                </thead>
                <tbody>
                  {analyses.map((a, i) => {
                    const prev = analyses[i + 1]
                    const diff = prev ? a.score - prev.score : null
                    return (
                      <tr key={a.id} className="border-t border-border">
                        <td className="py-2 pr-3 whitespace-nowrap">{new Date(a.created_at).toLocaleDateString()}</td>
                        <td className="py-2 pr-3">
                          <span className="text-xs text-muted mr-1">{a.mode === 'jd' ? 'JD' : 'Role'}</span>
                          {a.target}
                        </td>
                        <td className="py-2 pr-3 font-display">{a.score}%</td>
                        <td className="py-2 pr-3">
                          {diff === null ? '—' : <span className={diff >= 0 ? 'text-success' : 'text-danger'}>{diff >= 0 ? `+${diff}` : diff}</span>}
                        </td>
                        <td className="py-2 text-xs text-muted">{a.missing.slice(0, 4).join(', ') || 'none'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </PageShell>
  )
}

function Stat({ label, value, icon, i }: { label: string; value: string; icon?: React.ReactNode; i: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.07 * i }}
      className="glass rounded-3xl p-5"
    >
      <p className="text-xs text-muted uppercase tracking-wider">{label}</p>
      <p className="mt-2 font-display text-3xl flex items-center gap-2">
        {value} {icon}
      </p>
    </motion.div>
  )
}

function TrendChart({ rows }: { rows: SavedAnalysis[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const w = 720
  const h = 220
  const pad = 32
  if (rows.length < 2) return <p className="mt-6 text-sm text-muted">Run one more analysis to see your trend line.</p>
  const x = (i: number) => pad + (i * (w - 2 * pad)) / (rows.length - 1)
  const y = (v: number) => h - pad - (v / 100) * (h - 2 * pad)
  const path = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i)},${y(r.score)}`).join(' ')
  const area = `${path} L${x(rows.length - 1)},${h - pad} L${x(0)},${h - pad} Z`
  const active = hover !== null ? rows[hover] : null
  return (
    <div className="mt-4 relative">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Score trend over time">
        <defs>
          <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#6ee7ff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#6ee7ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((g) => (
          <g key={g}>
            <line x1={pad} x2={w - pad} y1={y(g)} y2={y(g)} stroke="rgba(255,255,255,0.06)" />
            <text x={pad - 8} y={y(g) + 4} textAnchor="end" fontSize="10" fill="#8b93ab">
              {g}
            </text>
          </g>
        ))}
        <motion.path d={area} fill="url(#trendFill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} />
        <motion.path
          d={path}
          fill="none"
          stroke="#6ee7ff"
          strokeWidth="2.5"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, ease: 'easeInOut' }}
        />
        {rows.map((r, i) => (
          <circle
            key={r.id}
            cx={x(i)}
            cy={y(r.score)}
            r={hover === i ? 7 : 4.5}
            fill={hover === i ? '#6ee7ff' : '#07080d'}
            stroke="#6ee7ff"
            strokeWidth="2"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            style={{ cursor: 'pointer', transition: 'r 150ms' }}
          />
        ))}
      </svg>
      {active ? (
        <div className="pointer-events-none absolute top-0 right-0 glass rounded-xl px-3 py-2 text-xs">
          <p className="font-display text-base">{active.score}%</p>
          <p>{active.target}</p>
          <p className="text-muted">{new Date(active.created_at).toLocaleString()}</p>
        </div>
      ) : null}
    </div>
  )
}

function buildInsights(rows: SavedAnalysis[]) {
  if (!rows.length) return { best: 0, delta: 0, notes: [] as string[], recurring: [] as [string, number][], fixed: [] as string[] }
  const best = Math.max(...rows.map((r) => r.score))
  const first = rows[rows.length - 1]
  const latest = rows[0]
  const delta = latest.score - first.score
  const counts = new Map<string, number>()
  rows.forEach((r) => r.missing.forEach((m) => counts.set(m, (counts.get(m) ?? 0) + 1)))
  const recurring = [...counts.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8)
  const earlierMissing = new Set(rows.slice(1).flatMap((r) => r.missing))
  const fixed = [...earlierMissing].filter((s) => latest.matched.includes(s)).slice(0, 8)

  const notes: string[] = []
  if (rows.length === 1) notes.push('This is your baseline. Apply a few fixes and re-run to see your progress.')
  else if (delta > 0) notes.push(`Your score has improved by ${delta} points since your first analysis — keep going!`)
  else if (delta < 0) notes.push(`Your latest score is ${-delta} points below your first — you may be targeting harder roles; that's fine.`)
  else notes.push('Your score is steady. Focus on the recurring gaps below for the biggest jump.')
  if (recurring.length) notes.push(`${recurring[0][0]} appears as a gap in ${recurring[0][1]} analyses — it's your highest-impact skill to build next.`)
  const jdCount = rows.filter((r) => r.mode === 'jd').length
  if (jdCount < rows.length / 2) notes.push('Try matching against real job descriptions — it gives sharper, job-specific feedback.')
  if (latest.score >= 75) notes.push('You are in the "strong match" band — start applying and practise interviews for this job.')
  return { best, delta, notes, recurring, fixed }
}
