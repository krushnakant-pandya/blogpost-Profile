import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** Hero number tile; optional delta vs previous period and link. */
export function KpiTile({ label, value, hint, delta, to, icon }:
  { label: string; value: number | string; hint?: ReactNode; delta?: { value: number; label: string }; to?: string; icon?: ReactNode }) {
  const body = (
    <div className="flex h-full flex-col gap-1 rounded-xl border border-line bg-white p-4 transition-colors hover:border-brand/40">
      <div className="flex items-center justify-between text-xs font-semibold tracking-wide text-muted uppercase">
        <span>{label}</span>{icon}
      </div>
      <p className="text-[30px] leading-tight font-bold text-ink tabular-nums">{value}</p>
      {delta && (
        <p className="text-xs text-muted">
          <span className={`font-semibold ${delta.value > 0 ? 'text-green-700' : delta.value < 0 ? 'text-red-700' : 'text-muted'}`}>
            {delta.value > 0 ? '▲' : delta.value < 0 ? '▼' : '■'} {Math.abs(delta.value)}
          </span>{' '}{delta.label}
        </p>
      )}
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  )
  return to ? <Link to={to} className="block h-full">{body}</Link> : body
}
