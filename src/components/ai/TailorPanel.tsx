import { ArrowRight, Copy, Loader2, Sparkles, Wand2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Card } from '@/components/jd/JDAnalysisView'
import { Button } from '@/components/ui/button'
import { aiTailor, parseApiError } from '@/lib/api'
import type { HistoryItem, TailorResult } from '@/types/ai'

export function TailorPanel({
  resumeText,
  jdText,
  target,
  analysis,
  history,
  result,
  onResult,
}: {
  resumeText: string
  jdText: string | null
  target: string
  analysis: unknown
  history: HistoryItem[]
  result: TailorResult | null
  onResult: (r: TailorResult) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      onResult(await aiTailor({ resume_text: resumeText, jd_text: jdText, target, analysis, history }))
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setBusy(false)
    }
  }

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text).then(() => toast.success('Copied'))
  }

  return (
    <Card className="mt-6 relative overflow-hidden border-primary/30">
      <div className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-secondary/20 blur-3xl" aria-hidden />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-primary inline-flex items-center gap-2">
            <Sparkles className="size-3.5" aria-hidden /> Gemini AI
          </p>
          <h3 className="font-display text-2xl mt-1">Tailor my resume for this {jdText ? 'job' : 'role'}</h3>
          <p className="text-sm text-muted mt-1">
            Rewrites your weakest bullets, suggests keywords and section edits. It never invents numbers — fill [placeholders] with real values.
          </p>
        </div>
        <Button onClick={() => void run()} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wand2 className="size-4" aria-hidden />}
          {busy ? 'Thinking…' : result ? 'Regenerate' : 'Generate suggestions'}
        </Button>
      </div>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}

      <AnimatePresence>
        {busy && !result ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-6 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 rounded-2xl bg-white/5 animate-pulse" />
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {result ? (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-6 space-y-6">
          {result.headline ? <p className="text-lg">{result.headline}</p> : null}
          {result.progress_note ? (
            <p className="rounded-2xl bg-primary/10 border border-primary/30 p-3 text-sm">📈 {result.progress_note}</p>
          ) : null}

          {result.summary_rewrite ? (
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs uppercase tracking-wider text-muted">Suggested summary</p>
                <button className="text-xs text-primary inline-flex items-center gap-1 cursor-pointer" onClick={() => copy(result.summary_rewrite!)}>
                  <Copy className="size-3" aria-hidden /> Copy
                </button>
              </div>
              <p className="mt-2 rounded-2xl bg-white/5 p-4 text-sm">{result.summary_rewrite}</p>
            </div>
          ) : null}

          {result.bullet_rewrites?.length ? (
            <div>
              <p className="text-xs uppercase tracking-wider text-muted">Bullet rewrites — before → after</p>
              <div className="mt-2 space-y-3">
                {result.bullet_rewrites.map((b, i) => (
                  <motion.div
                    key={b.original + i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.08 * i }}
                    className="rounded-2xl border border-border p-4 text-sm"
                  >
                    <p className="text-muted line-through decoration-danger/50">{b.original}</p>
                    <div className="mt-2 flex gap-2">
                      <ArrowRight className="size-4 text-success mt-0.5 shrink-0" aria-hidden />
                      <p className="text-foreground">{b.improved}</p>
                      <button className="ml-auto text-muted hover:text-primary cursor-pointer shrink-0" aria-label="Copy improved bullet" onClick={() => copy(b.improved)}>
                        <Copy className="size-4" />
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-primary/80">{b.why}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            {result.keywords_to_add?.length ? (
              <div className="rounded-2xl bg-white/5 p-4">
                <p className="text-xs uppercase tracking-wider text-muted">Keywords to add (honestly)</p>
                <ul className="mt-2 space-y-2 text-sm">
                  {result.keywords_to_add.map((k) => (
                    <li key={k.keyword}>
                      <span className="text-primary font-medium">{k.keyword}</span> → {k.where}
                      <span className="block text-xs text-muted">Only if: {k.only_if}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {result.section_changes?.length ? (
              <div className="rounded-2xl bg-white/5 p-4">
                <p className="text-xs uppercase tracking-wider text-muted">Section edits</p>
                <ul className="mt-2 space-y-2 text-sm">
                  {result.section_changes.map((s, i) => (
                    <li key={i}>
                      <span className="font-medium">{s.section}:</span> {s.change}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {result.ats_formatting_tips?.length ? (
              <div>
                <p className="text-xs uppercase tracking-wider text-muted">ATS formatting tips</p>
                <ul className="mt-2 space-y-1 text-sm list-disc pl-5">
                  {result.ats_formatting_tips.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {result.next_steps?.length ? (
              <div>
                <p className="text-xs uppercase tracking-wider text-muted">Next steps</p>
                <ol className="mt-2 space-y-1 text-sm list-decimal pl-5">
                  {result.next_steps.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </motion.div>
      ) : null}
    </Card>
  )
}
