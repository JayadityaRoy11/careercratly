import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ResumeAnalyzeResponse, ResumeUploadResponse } from '@/types'
import type { JDAnalysis, TailorResult } from '@/types/ai'

export type AnalyzeMode = 'jd' | 'role'

interface SessionState {
  resume: ResumeUploadResponse | null
  analysis: ResumeAnalyzeResponse | null
  jdAnalysis: JDAnalysis | null
  tailor: TailorResult | null
  jdText: string
  jdTitle: string
  mode: AnalyzeMode
  targetRole: string
  setResume: (resume: ResumeUploadResponse | null) => void
  setAnalysis: (analysis: ResumeAnalyzeResponse | null) => void
  setJdAnalysis: (analysis: JDAnalysis | null) => void
  setTailor: (tailor: TailorResult | null) => void
  setJdText: (text: string) => void
  setJdTitle: (title: string) => void
  setMode: (mode: AnalyzeMode) => void
  setTargetRole: (role: string) => void
  reset: () => void
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      resume: null,
      analysis: null,
      jdAnalysis: null,
      tailor: null,
      jdText: '',
      jdTitle: '',
      mode: 'jd',
      targetRole: 'Data Scientist',
      setResume: (resume) => set({ resume, analysis: null, jdAnalysis: null, tailor: null }),
      setAnalysis: (analysis) => set({ analysis }),
      setJdAnalysis: (jdAnalysis) => set({ jdAnalysis }),
      setTailor: (tailor) => set({ tailor }),
      setJdText: (jdText) => set({ jdText }),
      setJdTitle: (jdTitle) => set({ jdTitle }),
      setMode: (mode) => set({ mode }),
      setTargetRole: (targetRole) => set({ targetRole }),
      reset: () =>
        set({ resume: null, analysis: null, jdAnalysis: null, tailor: null, jdText: '', jdTitle: '', targetRole: 'Data Scientist' }),
    }),
    {
      name: 'careercratly-session',
      version: 2,
      partialize: (state) => ({
        resume: state.resume ? { ...state.resume, text: state.resume.text.slice(0, 15000) } : null,
        analysis: state.analysis,
        jdAnalysis: state.jdAnalysis,
        tailor: state.tailor,
        jdText: state.jdText.slice(0, 15000),
        jdTitle: state.jdTitle,
        mode: state.mode,
        targetRole: state.targetRole,
      }),
    },
  ),
)

/** Short, serialisable summary of the latest analysis for the AI coach. */
export function analysisSummary(state: Pick<SessionState, 'analysis' | 'jdAnalysis' | 'mode'>) {
  if (state.mode === 'jd' && state.jdAnalysis) {
    const a = state.jdAnalysis
    return {
      type: 'job_description',
      job_title: a.job_title,
      score: a.score,
      band: a.match_band.label,
      matched: a.matched_skills,
      missing_required: a.missing_required,
      missing_preferred: a.missing_preferred,
      improvements: a.improvements.slice(0, 6),
    }
  }
  if (state.analysis) {
    const a = state.analysis
    return {
      type: 'target_role',
      role: a.target_role,
      score: a.score,
      matched: a.matched_skills,
      missing: a.missing_skills,
      improvements: a.improvements.slice(0, 6),
    }
  }
  return null
}
