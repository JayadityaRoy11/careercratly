import { useEffect, useState } from 'react'
import { usePrefersReducedMotion } from '@/hooks/useMedia'

function ringColor(value: number) {
  if (value >= 75) return '#34d399'
  if (value >= 55) return '#6ee7ff'
  if (value >= 35) return '#fbbf24'
  return '#f87171'
}

export function ScoreRing({ value, label = 'Resume Match Score' }: { value: number; label?: string }) {
  const reduced = usePrefersReducedMotion()
  const [shown, setShown] = useState(reduced ? value : 0)
  useEffect(() => {
    if (reduced) {
      setShown(value)
      return
    }
    setShown(0)
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1100)
      const eased = 1 - Math.pow(1 - t, 3)
      setShown(Math.round(value * eased))
      if (t < 1) requestAnimationFrame(tick)
    }
    const id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [value, reduced])

  const r = 54
  const c = 2 * Math.PI * r
  const offset = c - (shown / 100) * c
  const color = ringColor(value)

  return (
    <div className="relative grid place-items-center">
      <svg width="160" height="160" viewBox="0 0 140 140" aria-hidden>
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 70 70)"
          style={{ filter: `drop-shadow(0 0 8px ${color}66)` }}
        />
      </svg>
      <div className="absolute text-center" role="img" aria-label={`${label}: ${value} out of 100`}>
        <p className="font-display text-4xl">{shown}%</p>
        <p className="text-[10px] uppercase tracking-widest text-muted max-w-24 mx-auto leading-tight">{label}</p>
      </div>
    </div>
  )
}
