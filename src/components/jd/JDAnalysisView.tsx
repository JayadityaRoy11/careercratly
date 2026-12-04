import { AlertTriangle, Check, CircleDashed, GraduationCap, Sparkles, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { ScoreRing } from '@/components/resume/ScoreRing'
import { cn } from '@/lib/cn'
import type { JDAnalysis, KeywordRow } from '@/types/ai'

const COMPONENT_LABELS: Record<string, string> = {
  required_skill_coverage: 'Must-have skills',
  preferred_skill_coverage: 'Nice-to-have skills',
  jd_language_overlap: 'JD wording overlap',
  experience_project_relevance: 'Experience & projects',
  resume_section_completeness: 'Section completeness',
  india_hiring_standards: 'Indian recruiter checks',
}

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.06 * i, duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } }),
}

export function Card({ children, className, i = 0 }: { children: React.ReactNode; className?: string; i?: number }) {
  return (
    <motion.section
      variants={fadeUp}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-40px' }}
      custom={i}
      className={cn('glass rounded-3xl p-6', className)}
    >
      {children}
    </motion.section>
  )
}

export function JDAnalysisView({ analysis }: { analysis: JDAnalysis }) {
  const [filter, setFilter] = useState<'all' | 'missing' | 'matched'>('all')
  const rows = analysis.keyword_table.filter((r) =>
    filter === 'all' ? true : filter === 'missing' ? r.status !== 'matched' : r.status === 'matched',
  )
  const bullets = analysis.intelligence.bullet_analysis

  return (
    <div className="mt-10 space-y-6">
      {/* Hero summary */}
      <Card className="grid gap-6 md:grid-cols-[auto_1fr] items-center">
        <ScoreRing value={analysis.score} label="JD Match Rate" />
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-primary">Matched against</p>
          <h2 className="font-display text-2xl sm:text-3xl mt-1">{analysis.job_title}</h2>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/5 border border-border px-3 py-1 text-sm">
            <Sparkles className="size-4 text-primary" aria-hidden /> {analysis.match_band.label}
          </p>
          <p className="mt-3 text-muted">{analysis.match_band.advice}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <Chip tone="ok">{analysis.matched_skills.length} skills matched</Chip>
            <Chip tone="bad">{analysis.missing_required.length} must-haves missing</Chip>
            <Chip tone="warn">{analysis.missing_preferred.length} nice-to-haves missing</Chip>
            {analysis.requirements.fresher_friendly ? <Chip tone="ok">Fresher friendly</Chip> : null}
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Score breakdown */}
        <Card i={1}>
          <h3 className="font-display text-lg">How your score is calculated</h3>
          <p className="text-xs text-muted mt-1">Every point is explainable — no black box.</p>
          <div className="mt-4 space-y-3">
            {Object.entries(analysis.weights).map(([key, weight]) => {
              const value = analysis.components[key] ?? 0
              const pts = Math.round(value * weight)
              return (
                <div key={key}>
                  <div className="flex justify-between text-sm">
                    <span>{COMPONENT_LABELS[key] ?? key}</span>
                    <span className="text-muted">
                      <span className="text-foreground">{pts}</span> / {weight}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 mt-1 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-secondary"
                      initial={{ width: 0 }}
                      whileInView={{ width: `${Math.round(value * 100)}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.9, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </Card>

        {/* Profile completeness */}
        <Card i={2}>
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-lg">Profile completeness</h3>
            <span className="font-display text-2xl text-primary">{analysis.profile_completeness.percent}%</span>
          </div>
          <p className="text-xs text-muted mt-1">What Naukri / LinkedIn recruiters expect to see.</p>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-sm">
            {analysis.profile_completeness.items.map((item) => (
              <li key={item.label} className="flex items-center gap-2">
                {item.done ? (
                  <Check className="size-4 text-success shrink-0" aria-label="present" />
                ) : (
                  <X className="size-4 text-danger shrink-0" aria-label="missing" />
                )}
                <span className={item.done ? '' : 'text-muted'}>{item.label}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 rounded-2xl bg-white/5 p-3 text-sm flex gap-3">
            <GraduationCap className="size-5 text-primary shrink-0" aria-hidden />
            <div>
              {analysis.requirements.years_required !== null ? (
                <p>JD asks for ~{analysis.requirements.years_required}+ year(s) experience.</p>
              ) : (
                <p>No minimum experience stated in the JD.</p>
              )}
              {analysis.requirements.degrees_in_jd.length ? (
                <p className="text-muted">
                  Degree: {analysis.requirements.degrees_in_jd.join(' / ')} —{' '}
                  {analysis.requirements.degree_match ? 'you match ✓' : 'not found on your resume'}
                </p>
              ) : null}
            </div>
          </div>
        </Card>
      </div>

      {/* Keyword table */}
      <Card i={3}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg">Skills & keywords from the JD</h3>
            <p className="text-xs text-muted mt-1">ATS tools match exact words. Add missing ones only if you truly have them.</p>
          </div>
          <div className="flex gap-1 rounded-full bg-white/5 p-1 text-xs" role="tablist" aria-label="Filter keywords">
            {(['all', 'missing', 'matched'] as const).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={cn('rounded-full px-3 py-1 capitalize cursor-pointer transition', filter === f ? 'bg-primary text-bg' : 'text-muted hover:text-foreground')}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted text-left">
              <tr>
                <th className="py-2 pr-3 font-normal">Skill</th>
                <th className="py-2 pr-3 font-normal">Importance</th>
                <th className="py-2 pr-3 font-normal text-center">In JD</th>
                <th className="py-2 pr-3 font-normal text-center">In resume</th>
                <th className="py-2 font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <KeywordTr key={row.skill} row={row} />
              ))}
            </tbody>
          </table>
        </div>
        {analysis.partial_matches.length ? (
          <p className="mt-3 text-xs text-muted">
            Partial = you have a related skill ({analysis.partial_matches.map((p) => `${p.related_found} → ${p.skill}`).join('; ')}).
          </p>
        ) : null}
        {analysis.soft_skills.length ? (
          <div className="mt-5">
            <p className="text-xs uppercase tracking-wider text-muted">Soft skills the JD mentions</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {analysis.soft_skills.map((s) => (
                <Chip key={s.skill} tone={s.in_resume ? 'ok' : 'warn'}>
                  {s.in_resume ? '✓ ' : ''}
                  {s.skill}
                </Chip>
              ))}
            </div>
          </div>
        ) : null}
      </Card>

      {/* Strengths & fixes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card i={4}>
          <h3 className="font-display text-lg text-success">What's working</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {analysis.strengths.map((s) => (
              <li key={s} className="flex gap-2">
                <Check className="size-4 text-success mt-1 shrink-0" aria-hidden />
                {s}
              </li>
            ))}
          </ul>
        </Card>
        <Card i={5}>
          <h3 className="font-display text-lg text-warning">Fix these first</h3>
          <ol className="mt-3 space-y-2 text-sm list-decimal pl-5">
            {analysis.improvements.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </Card>
      </div>

      {/* Line by line */}
      <Card i={6}>
        <h3 className="font-display text-lg">Line-by-line bullet review</h3>
        <p className="text-xs text-muted mt-1">
          {bullets.count} lines checked · {bullets.weak_count} need work. {bullets.guidance}
        </p>
        <ul className="mt-4 space-y-2">
          {bullets.items.map((b) => {
            const good = !b.weak && b.has_metric
            return (
              <li key={b.text} className={cn('rounded-2xl border p-3 text-sm', good ? 'border-success/30 bg-success/5' : 'border-warning/30 bg-warning/5')}>
                <div className="flex gap-2">
                  {good ? (
                    <Check className="size-4 text-success mt-1 shrink-0" aria-hidden />
                  ) : (
                    <AlertTriangle className="size-4 text-warning mt-1 shrink-0" aria-hidden />
                  )}
                  <div>
                    <p>{b.text}</p>
                    {!good ? <p className="text-xs text-muted mt-1">Issue: {b.problem}</p> : null}
                  </div>
                </div>
              </li>
            )
          })}
          {!bullets.items.length ? <li className="text-sm text-muted">No bullet lines detected under Experience/Projects headings.</li> : null}
        </ul>
      </Card>

      {/* Section reviews */}
      <Card i={7}>
        <h3 className="font-display text-lg">Section-by-section</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {analysis.intelligence.section_reviews.map((s) => (
            <div key={s.name} className="rounded-2xl bg-white/5 p-4">
              <div className="flex items-center justify-between">
                <p className="capitalize font-medium">{s.name}</p>
                {s.status === 'present' ? (
                  <span className="text-xs text-primary">{s.score}/100</span>
                ) : (
                  <span className="text-xs text-danger inline-flex items-center gap-1">
                    <CircleDashed className="size-3" aria-hidden /> missing
                  </span>
                )}
              </div>
              <ul className="mt-2 text-xs text-muted space-y-1">
                {[...s.issues, ...s.improvements].slice(0, 3).map((x) => (
                  <li key={x}>• {x}</li>
                ))}
                {!s.issues.length && !s.improvements.length ? <li>• Looks good.</li> : null}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <p className="text-xs text-muted">{analysis.disclaimer}</p>
    </div>
  )
}

function KeywordTr({ row }: { row: KeywordRow }) {
  return (
    <tr className="border-t border-border">
      <td className="py-2 pr-3 font-medium">{row.skill}</td>
      <td className="py-2 pr-3">
        <span className={cn('text-xs', row.importance === 'required' ? 'text-primary' : 'text-muted')}>
          {row.importance === 'required' ? 'Must-have' : 'Nice-to-have'}
        </span>
      </td>
      <td className="py-2 pr-3 text-center">{row.jd_mentions}</td>
      <td className="py-2 pr-3 text-center">{row.resume_mentions}</td>
      <td className="py-2">
        <Chip tone={row.status === 'matched' ? 'ok' : row.status === 'partial' ? 'warn' : 'bad'}>{row.status}</Chip>
      </td>
    </tr>
  )
}

export function Chip({ children, tone }: { children: React.ReactNode; tone: 'ok' | 'warn' | 'bad' | 'neutral' }) {
  const tones = {
    ok: 'bg-success/10 text-success border-success/30',
    warn: 'bg-warning/10 text-warning border-warning/30',
    bad: 'bg-danger/10 text-danger border-danger/30',
    neutral: 'bg-white/5 text-muted border-border',
  }
  return <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs capitalize', tones[tone])}>{children}</span>
}
