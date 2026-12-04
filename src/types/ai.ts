import type { PartialMatch } from '@/types'

export interface KeywordRow {
  skill: string
  importance: 'required' | 'preferred'
  jd_mentions: number
  resume_mentions: number
  status: 'matched' | 'partial' | 'missing'
}

export interface BulletItem {
  text: string
  has_action: boolean
  has_metric: boolean
  weak: boolean
  problem: string
  suggested_structure: string
}

export interface SectionReview {
  name: string
  status: 'present' | 'missing'
  score: number
  strengths: string[]
  issues: string[]
  improvements: string[]
}

export interface JDAnalysis {
  mode: 'jd'
  score: number
  score_label: string
  match_band: { label: string; advice: string }
  job_title: string
  jd_skills: { required: string[]; preferred: string[] }
  matched_skills: string[]
  missing_required: string[]
  missing_preferred: string[]
  partial_matches: PartialMatch[]
  keyword_table: KeywordRow[]
  soft_skills: { skill: string; in_jd: boolean; in_resume: boolean }[]
  requirements: {
    years_required: number | null
    years_found_in_resume: boolean
    fresher_friendly: boolean
    degrees_in_jd: string[]
    degrees_in_resume: string[]
    degree_match: boolean
  }
  extracted_skills: string[]
  strengths: string[]
  improvements: string[]
  components: Record<string, number>
  weights: Record<string, number>
  profile_completeness: { percent: number; items: { label: string; done: boolean }[] }
  india_checks: Record<string, unknown>
  intelligence: {
    contact: { email_found: boolean; phone_found: boolean; links_found: string[]; issues: string[] }
    section_reviews: SectionReview[]
    bullet_analysis: { count: number; items: BulletItem[]; weak_count: number; guidance: string }
    [key: string]: unknown
  }
  disclaimer: string
}

export interface TailorResult {
  headline?: string
  summary_rewrite?: string
  bullet_rewrites?: { original: string; improved: string; why: string }[]
  keywords_to_add?: { keyword: string; where: string; only_if: string }[]
  section_changes?: { section: string; change: string }[]
  ats_formatting_tips?: string[]
  progress_note?: string
  next_steps?: string[]
}

export interface HistoryItem {
  created_at: string
  target: string
  score: number
  missing: string[]
}

export interface ChatMessage {
  role: 'user' | 'model'
  text: string
}

export interface JDQuestion {
  question: string
  type: string
  skill: string
  why_asked: string
  answer_points: string[]
}

export interface AIEvaluation {
  score: number
  technical_accuracy: number
  structure: number
  communication: number
  relevance_to_jd: number
  verdict?: string
  strengths: string[]
  gaps: string[]
  improved_answer?: string
  follow_up_question?: string
}
