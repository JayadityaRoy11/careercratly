import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { CoachChat } from '@/components/ai/CoachChat'
import { Background } from '@/components/layout/Background'
import { Navbar } from '@/components/layout/Navbar'
import { SmoothScroll } from '@/components/layout/SmoothScroll'
import { WelcomeModal } from '@/components/onboarding/WelcomeModal'
import { useHtmlLang, useT } from '@/i18n'
import { useAuthStore } from '@/store/auth'

export function Layout() {
  const t = useT()
  const location = useLocation()
  const init = useAuthStore((s) => s.init)
  useHtmlLang()
  useEffect(() => init(), [init])
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [location.pathname])

  return (
    <SmoothScroll>
      <Background />
      <div className="min-h-svh flex flex-col overflow-x-clip">
        <Navbar />
        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="border-t border-border py-8 text-center text-xs text-muted">
          {t('footer')} · {new Date().getFullYear()}
        </footer>
      </div>
      <WelcomeModal />
      <CoachChat />
    </SmoothScroll>
  )
}
