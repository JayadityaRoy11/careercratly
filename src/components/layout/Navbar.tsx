import { Bell, Languages, LogIn, LogOut, Menu, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { authEnabled } from '@/lib/supabase'
import { useT, type StringKey } from '@/i18n'
import { displayName, useAuthStore } from '@/store/auth'
import { usePrefsStore } from '@/store/prefs'

const BASE_LINKS: { to: string; label: StringKey }[] = [
  { to: '/', label: 'nav.home' },
  { to: '/resume-analyzer', label: 'nav.resume' },
  { to: '/interview-prep', label: 'nav.interview' },
  { to: '/job-portal', label: 'nav.jobs' },
  { to: '/alerts', label: 'nav.alerts' },
  { to: '/about', label: 'nav.about' },
]

function LanguageToggle({ className = '' }: { className?: string }) {
  const t = useT()
  const { lang, setLang } = usePrefsStore()
  return (
    <button
      type="button"
      onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
      aria-label={t('nav.languageAria')}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-border px-3 min-h-9 text-sm hover:bg-white/5 cursor-pointer',
        className,
      )}
    >
      <Languages className="size-4" aria-hidden />
      {t('nav.language')}
    </button>
  )
}

function AccountButton({ mobile = false, onDone }: { mobile?: boolean; onDone?: () => void }) {
  const t = useT()
  const { user, signOut } = useAuthStore()
  const navigate = useNavigate()
  if (!authEnabled) return null
  if (!user) {
    return (
      <Link to="/login" onClick={onDone}>
        <Button size="sm" variant="secondary" className={mobile ? 'w-full' : ''}>
          <LogIn className="size-4" aria-hidden /> {t('nav.login')}
        </Button>
      </Link>
    )
  }
  const name = displayName(user)
  return (
    <div className={cn('flex items-center gap-2', mobile && 'justify-between')}>
      <Link to="/progress" onClick={onDone} className="flex items-center gap-2" title={user.email ?? ''}>
        <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-primary to-secondary text-bg text-xs font-bold uppercase">
          {name.slice(0, 1)}
        </span>
        {mobile ? <span className="text-sm">{name}</span> : null}
      </Link>
      <button
        type="button"
        onClick={() => {
          void signOut()
          onDone?.()
          navigate('/')
        }}
        className="text-muted hover:text-foreground cursor-pointer p-1"
        aria-label={t('nav.logout')}
        title={t('nav.logout')}
      >
        <LogOut className="size-4" />
      </button>
    </div>
  )
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const t = useT()
  const user = useAuthStore((s) => s.user)
  const links = user ? [...BASE_LINKS.slice(0, 3), { to: '/progress', label: 'nav.progress' as StringKey }, ...BASE_LINKS.slice(3)] : BASE_LINKS

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={cn('sticky top-0 z-50 transition-colors duration-300', scrolled ? 'glass' : 'bg-transparent')}>
      <div className="mx-auto flex w-full max-w-[90rem] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-10">
        <Link to="/" className="flex items-center gap-2">
          <motion.span
            whileHover={{ rotate: -8, scale: 1.08 }}
            className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-primary/30 to-secondary/30 text-primary font-display text-xs"
          >
            CC
          </motion.span>
          <span className="font-display text-sm tracking-wide">CareerCratly.AI</span>
        </Link>
        <nav className="hidden lg:flex items-center gap-1 text-sm text-muted" aria-label="Primary">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className="relative px-3 py-1.5 rounded-full hover:text-foreground transition">
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <motion.span layoutId="nav-active" className="absolute inset-0 rounded-full bg-white/8 border border-primary/30" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
                  ) : null}
                  <span className={cn('relative', isActive && 'text-primary')}>
                    {link.to === '/alerts' ? <Bell className="inline size-3.5 mr-1 -mt-0.5" aria-hidden /> : null}
                    {t(link.label)}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="hidden lg:flex items-center gap-2">
          <LanguageToggle />
          <AccountButton />
          <Link to="/resume-analyzer">
            <Button size="sm">{t('nav.cta')}</Button>
          </Link>
        </div>
        <LanguageToggle className="lg:hidden ml-auto" />
        <button
          type="button"
          className="lg:hidden p-2 min-h-11 min-w-11 cursor-pointer"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open ? (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="lg:hidden glass border-t px-4 py-4 flex flex-col gap-3">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className="text-sm py-2" end={link.to === '/'} onClick={() => setOpen(false)}>
              {t(link.label)}
            </NavLink>
          ))}
          <AccountButton mobile onDone={() => setOpen(false)} />
          <Link to="/resume-analyzer" onClick={() => setOpen(false)}>
            <Button className="w-full">{t('nav.cta')}</Button>
          </Link>
        </motion.div>
      ) : null}
    </header>
  )
}
