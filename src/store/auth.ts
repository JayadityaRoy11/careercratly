import type { Session, User } from '@supabase/supabase-js'
import { create } from 'zustand'
import { supabase } from '@/lib/supabase'

interface AuthState {
  user: User | null
  session: Session | null
  ready: boolean
  init: () => void
  signOut: () => Promise<void>
}

let initialised = false

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  session: null,
  ready: !supabase,
  init: () => {
    if (initialised || !supabase) return
    initialised = true
    void supabase.auth.getSession().then(({ data }) => {
      set({ session: data.session, user: data.session?.user ?? null, ready: true })
    })
    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session, user: session?.user ?? null, ready: true })
    })
  },
  signOut: async () => {
    await supabase?.auth.signOut()
    set({ user: null, session: null })
  },
}))

export function displayName(user: User | null) {
  if (!user) return ''
  const meta = user.user_metadata as { full_name?: string } | undefined
  return meta?.full_name || user.email?.split('@')[0] || 'You'
}
