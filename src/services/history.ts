import { supabase } from '@/lib/supabase'
import type { HistoryItem } from '@/types/ai'

export interface SavedResume {
  id: string
  filename: string
  text: string
  pages: number | null
  skills: string[]
  created_at: string
}

export interface SavedAnalysis {
  id: string
  resume_id: string | null
  mode: 'role' | 'jd'
  target: string
  jd_text: string | null
  score: number
  matched: string[]
  missing: string[]
  components: Record<string, number>
  top_improvements: string[]
  created_at: string
}

/** Saves the resume once per (filename + text) and returns its id. */
export async function saveResume(resume: { filename: string; text: string; pages?: number; skills: string[] }) {
  if (!supabase) return null
  const { data: existing } = await supabase
    .from('resumes')
    .select('id, text')
    .eq('filename', resume.filename)
    .order('created_at', { ascending: false })
    .limit(1)
  if (existing?.[0] && existing[0].text === resume.text) return existing[0].id as string
  const { data, error } = await supabase
    .from('resumes')
    .insert({ filename: resume.filename, text: resume.text, pages: resume.pages ?? null, skills: resume.skills })
    .select('id')
    .single()
  if (error) throw error
  return data.id as string
}

export async function saveAnalysis(row: Omit<SavedAnalysis, 'id' | 'created_at'>) {
  if (!supabase) return
  const { error } = await supabase.from('analyses').insert(row)
  if (error) throw error
}

export async function listAnalyses(limit = 50): Promise<SavedAnalysis[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('analyses')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as SavedAnalysis[]
}

export async function listResumes(): Promise<SavedResume[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('resumes').select('*').order('created_at', { ascending: false }).limit(30)
  if (error) throw error
  return (data ?? []) as SavedResume[]
}

export async function deleteResume(id: string) {
  if (!supabase) return
  const { error } = await supabase.from('resumes').delete().eq('id', id)
  if (error) throw error
}

export function toHistory(rows: SavedAnalysis[]): HistoryItem[] {
  return rows.slice(0, 6).map((r) => ({ created_at: r.created_at, target: r.target, score: r.score, missing: r.missing }))
}
