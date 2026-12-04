import { useCallback, useEffect } from 'react'
import { usePrefsStore } from '@/store/prefs'
import { STRINGS, type StringKey } from '@/i18n/strings'

export type { Lang, StringKey } from '@/i18n/strings'

/** Returns a translate function for the current language. `{name}` placeholders are filled from vars. */
export function useT() {
  const lang = usePrefsStore((s) => s.lang)
  return useCallback(
    (key: StringKey, vars?: Record<string, string | number>) => {
      let value = STRINGS[lang][key] ?? STRINGS.en[key] ?? key
      if (vars) {
        for (const [name, replacement] of Object.entries(vars)) {
          value = value.replaceAll(`{${name}}`, String(replacement))
        }
      }
      return value
    },
    [lang],
  )
}

/** Keeps <html lang> in sync so screen readers and fonts pick the right language. */
export function useHtmlLang() {
  const lang = usePrefsStore((s) => s.lang)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
}
