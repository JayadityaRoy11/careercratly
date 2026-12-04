import { Bot, Loader2, MessageCircle, Send, Trash2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { aiChat, parseApiError } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { listAnalyses, toHistory } from '@/services/history'
import { analysisSummary, useSessionStore } from '@/store/session'
import type { ChatMessage } from '@/types/ai'

const STARTERS = [
  'How can I improve my resume for this job?',
  'Which missing skill should I learn first, and how?',
  'Write a cold LinkedIn message to a recruiter for this role',
  'What projects would make me stand out for Data Science roles in India?',
]

export function CoachChat() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const session = useSessionStore()
  const user = useAuthStore((s) => s.user)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  const send = async (text: string) => {
    const content = text.trim()
    if (!content || busy) return
    const next: ChatMessage[] = [...messages, { role: 'user', text: content }]
    setMessages(next)
    setInput('')
    setBusy(true)
    try {
      const history = user ? toHistory(await listAnalyses(6).catch(() => [])) : []
      const { reply } = await aiChat({
        messages: next,
        resume_text: session.resume?.text ?? null,
        jd_text: session.jdText || null,
        analysis_summary: analysisSummary(session),
        history,
      })
      setMessages([...next, { role: 'model', text: reply }])
    } catch (err) {
      setMessages([...next, { role: 'model', text: `⚠️ ${parseApiError(err).message}` }])
    } finally {
      setBusy(false)
    }
  }

  const context = [session.resume ? 'resume' : null, session.jdText ? 'job description' : null, user ? 'your history' : null].filter(Boolean)

  return (
    <>
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close AI coach' : 'Open AI coach'}
        className="fixed bottom-5 right-5 z-[60] size-14 rounded-full bg-gradient-to-br from-primary to-secondary text-bg grid place-items-center shadow-[0_0_30px_rgba(110,231,255,0.35)] cursor-pointer"
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.95 }}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
      >
        {open ? <X /> : <MessageCircle />}
      </motion.button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-label="CareerCratly AI coach"
            data-lenis-prevent
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="fixed bottom-24 right-4 sm:right-5 z-[60] w-[calc(100vw-2rem)] sm:w-[400px] h-[min(600px,calc(100svh-8rem))] glass rounded-3xl flex flex-col overflow-hidden shadow-2xl"
          >
            <header className="flex items-center gap-3 px-4 py-3 border-b border-border">
              <span className="grid size-9 place-items-center rounded-full bg-primary/15 text-primary">
                <Bot className="size-5" aria-hidden />
              </span>
              <div className="flex-1">
                <p className="font-display text-sm">CareerCratly Coach</p>
                <p className="text-[11px] text-muted">
                  Gemini AI · {context.length ? `knows your ${context.join(', ')}` : 'upload a resume for personalised help'}
                </p>
              </div>
              {messages.length ? (
                <button className="text-muted hover:text-foreground cursor-pointer" aria-label="Clear chat" onClick={() => setMessages([])}>
                  <Trash2 className="size-4" />
                </button>
              ) : null}
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 text-sm">
              {!messages.length ? (
                <div className="space-y-2">
                  <p className="text-muted">Hi! Ask me anything about your resume, a job, interviews or what to learn next. Hindi works too.</p>
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      onClick={() => void send(s)}
                      className="block w-full text-left rounded-2xl border border-border px-3 py-2 hover:border-primary/50 hover:bg-white/5 transition cursor-pointer"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : null}
              {messages.map((m, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={m.role === 'user' ? 'flex justify-end' : 'flex'}
                >
                  <div
                    className={
                      m.role === 'user'
                        ? 'max-w-[85%] rounded-2xl rounded-br-md bg-primary text-bg px-3 py-2'
                        : 'max-w-[90%] rounded-2xl rounded-bl-md bg-white/5 px-3 py-2'
                    }
                  >
                    <RichText text={m.text} />
                  </div>
                </motion.div>
              ))}
              {busy ? (
                <div className="flex items-center gap-2 text-muted">
                  <Loader2 className="size-4 animate-spin" aria-hidden /> Coach is typing…
                </div>
              ) : null}
              <div ref={endRef} />
            </div>

            <form
              className="border-t border-border p-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void send(input)
              }}
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask the coach…"
                aria-label="Message"
                className="flex-1 rounded-full bg-bg border border-border px-4 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="size-10 grid place-items-center rounded-full bg-primary text-bg disabled:opacity-40 cursor-pointer"
                aria-label="Send"
              >
                <Send className="size-4" />
              </button>
            </form>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}

/** Minimal, safe markdown: **bold**, bullet lines, numbered lines, paragraphs. No HTML injection. */
function RichText({ text }: { text: string }) {
  const lines = text.split('\n')
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim()
        if (!trimmed) return null
        const bullet = /^[-*•]\s+/.test(trimmed)
        const heading = /^#{1,4}\s+/.test(trimmed)
        const body = trimmed.replace(/^[-*•]\s+/, '').replace(/^#{1,4}\s+/, '')
        return (
          <p key={i} className={bullet ? 'pl-4 relative' : heading ? 'font-semibold mt-2' : ''}>
            {bullet ? <span className="absolute left-0">•</span> : null}
            <Bold text={body} />
          </p>
        )
      })}
    </div>
  )
}

function Bold({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') && p.endsWith('**') ? (
          <strong key={i}>{p.slice(2, -2)}</strong>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  )
}
