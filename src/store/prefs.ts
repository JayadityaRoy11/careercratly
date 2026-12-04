import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Lang } from '@/i18n/strings'
import type { Subscriber } from '@/types'

interface PrefsState {
  lang: Lang
  subscriber: Subscriber | null
  setLang: (lang: Lang) => void
  setSubscriber: (subscriber: Subscriber | null) => void
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      lang: 'en',
      subscriber: null,
      setLang: (lang) => set({ lang }),
      setSubscriber: (subscriber) => set({ subscriber }),
    }),
    { name: 'careercratly-prefs' },
  ),
)
