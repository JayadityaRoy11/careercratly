import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { Reveal } from '@/components/animations/Reveal'
import { Button } from '@/components/ui/button'
import { LEARNING_PROVIDERS, TARGET_ROLES } from '@/data/roles'
import { useT } from '@/i18n'

const HeroCanvas = lazy(() =>
  import('@/components/3d/HeroCanvas').then((m) => ({ default: m.HeroCanvas })),
)

const ROLE_META: Record<string, string> = {
  'Data Analyst': 'SQL · Excel · Power BI · ₹4–8 LPA',
  'Data Scientist': 'Python · ML · Statistics · ₹7–14 LPA',
  'Machine Learning Engineer': 'PyTorch · Docker · MLflow · ₹10–18 LPA',
  'AI Engineer': 'LLMs · NLP · RAG · ₹12–22 LPA',
  'Generative AI Engineer': 'LangChain · Agents · RAG · ₹12–30 LPA',
  'MLOps Engineer': 'Docker · K8s · CI/CD · ₹10–25 LPA',
}

export function LandingPage() {
  const t = useT()
  const flow = t('landing.flow').split('|')
  return (
    <div className="w-full overflow-x-clip">
      <section className="relative w-full min-h-[calc(100svh-4.5rem)] grid items-center gap-8 px-4 py-8 sm:px-8 lg:grid-cols-2 lg:gap-12 lg:px-12 xl:px-20">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.3em] text-primary">{t('landing.kicker')}</p>
          <h1 className="font-display mt-4 text-[clamp(2.1rem,5vw,4.75rem)] leading-[1.02]">
            {t('landing.title1')}
            <br />
            {t('landing.title2')}
            <br />
            {t('landing.title3')}
          </h1>
          <p className="mt-5 max-w-xl text-muted text-[0.95rem] sm:text-base">{t('landing.sub')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/resume-analyzer">
              <Button size="lg">{t('landing.ctaPrimary')}</Button>
            </Link>
            <Link to="/job-portal">
              <Button size="lg" variant="secondary">
                {t('landing.ctaSecondary')}
              </Button>
            </Link>
          </div>
        </div>
        <div className="relative h-[240px] sm:h-[340px] lg:h-[min(70vh,640px)] w-full rounded-3xl overflow-hidden border border-border">
          <Suspense
            fallback={<div className="h-full grid place-items-center text-muted text-sm">Initializing core…</div>}
          >
            <HeroCanvas />
          </Suspense>
        </div>
      </section>

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-20 py-16 sm:py-20">
        <div className="mx-auto max-w-[90rem]">
        <Reveal>
          <h2 className="font-display text-3xl sm:text-5xl">{t('landing.flowTitle')}</h2>
          <p className="mt-3 text-muted max-w-2xl">{t('landing.flowSub')}</p>
        </Reveal>
        <div className="mt-10 grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
          {flow.map((step, i) => (
            <Reveal key={step} delay={i * 0.08} className="glass rounded-2xl p-5">
              <p className="text-xs text-primary">0{i + 1}</p>
              <p className="font-display mt-2 text-xl">{step}</p>
            </Reveal>
          ))}
        </div>
        </div>
      </section>

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-20 py-16">
        <div className="mx-auto max-w-[90rem]">
        <Reveal>
          <h2 className="font-display text-3xl">{t('landing.intel')}</h2>
        </Reveal>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Resume Match Score', '82'],
            ['India ATS check', 'CGPA ✓ · GitHub ✓ · NPTEL ✗'],
            ['Missing', 'Statistics · MLflow'],
            ['Learn next', 'NPTEL ML · Kaggle Learn'],
          ].map(([k, v]) => (
            <Reveal key={k} className="glass rounded-2xl p-6">
              <p className="text-xs uppercase tracking-widest text-muted">{k}</p>
              <p className="mt-3 font-display text-2xl text-primary">{v}</p>
            </Reveal>
          ))}
        </div>
        </div>
      </section>

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-20 py-16">
        <div className="mx-auto max-w-[90rem]">
        <Reveal>
          <h2 className="font-display text-3xl">{t('landing.jobsTitle')}</h2>
        </Reveal>
        <div className="mt-8 grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
          {TARGET_ROLES.map((role) => (
            <Reveal key={role} className="glass rounded-2xl p-5 hover:-translate-y-1 transition">
              <p className="font-display text-lg">{role}</p>
              <p className="text-xs text-muted mt-3">{ROLE_META[role]}</p>
            </Reveal>
          ))}
        </div>
        <p className="text-sm text-muted mt-4">
          Naukri · Internshala · LinkedIn · Indeed · foundit · Instahyre · Wellfound · Cutshort
        </p>
        </div>
      </section>

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-20 py-16">
        <div className="mx-auto max-w-[90rem] grid grid-cols-1 md:grid-cols-2 gap-4">
          <Reveal className="glass rounded-2xl p-6 min-h-40">
            <p className="font-display text-xl">{t('landing.learnTitle')}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {LEARNING_PROVIDERS.map((name) => (
                <span key={name} className="rounded-full border border-border px-3 py-1 text-xs">
                  {name}
                </span>
              ))}
            </div>
          </Reveal>
          <Reveal className="glass rounded-2xl p-6 min-h-40">
            <p className="font-display text-xl">{t('landing.alertsTitle')}</p>
            <p className="text-sm text-muted mt-2">{t('landing.alertsBody')}</p>
          </Reveal>
        </div>
      </section>

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-20 py-16">
        <div className="mx-auto max-w-[90rem]">
        <Reveal className="glass rounded-3xl p-6 sm:p-8 grid md:grid-cols-2 gap-8 items-center">
          <div>
            <h2 className="font-display text-3xl">{t('landing.interviewTitle')}</h2>
            <p className="text-muted mt-3">{t('landing.interviewBody')}</p>
          </div>
          <div className="rounded-2xl border border-border bg-bg p-4 text-sm">
            <p className="text-muted">Question</p>
            <p className="mt-2">Explain how a RAG pipeline works end to end.</p>
            <div className="mt-4 h-10 rounded-full bg-white/5 overflow-hidden">
              <div className="h-full w-2/3 bg-primary/40" />
            </div>
          </div>
        </Reveal>
        </div>
      </section>

      <section className="w-full px-4 sm:px-8 lg:px-12 xl:px-20 py-20 sm:py-24 text-center">
        <div className="mx-auto max-w-4xl">
        <h2 className="font-display text-3xl sm:text-5xl">{t('landing.final')}</h2>
        <Link to="/resume-analyzer" className="inline-block mt-8">
          <Button size="lg">{t('landing.finalCta')}</Button>
        </Link>
        </div>
      </section>
    </div>
  )
}
