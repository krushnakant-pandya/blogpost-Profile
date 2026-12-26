import { useState, type ReactNode } from 'react'
import { BarChart3, Table2 } from 'lucide-react'
import { Card } from '../common/ui'

export interface TableSpec { columns: string[]; rows: (string | number)[][] }

/** Card with a chart and a table view of the same data (accessibility + exact values). */
export function ChartCard({ title, subtitle, legend, table, children, className = '' }:
  { title: string; subtitle?: string; legend?: ReactNode; table: TableSpec; children: ReactNode; className?: string }) {
  const [asTable, setAsTable] = useState(false)
  return (
    <Card className={className} title={title}
      action={
        <button onClick={() => setAsTable(t => !t)} aria-pressed={asTable}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-muted hover:bg-black/5 hover:text-ink">
          {asTable ? <><BarChart3 className="size-3.5" /> Chart</> : <><Table2 className="size-3.5" /> Table</>}
        </button>
      }>
      <div className="px-5 pt-3 pb-4">
        {(subtitle || legend) && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
            {!asTable && legend}
          </div>
        )}
        {asTable ? (
          <div className="max-h-[260px] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white text-left text-xs text-muted">
                <tr>{table.columns.map((c, i) => <th key={c} className={`py-1.5 ${i ? 'text-right' : ''}`}>{c}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {table.rows.map((r, i) => (
                  <tr key={i}>{r.map((v, j) => <td key={j} className={`py-1.5 ${j ? 'text-right tabular-nums' : ''}`}>{v}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : children}
      </div>
    </Card>
  )
}

export function LegendKey({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map(i => (
        <li key={i.label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={i.line ? 'h-0.5 w-3.5 rounded' : 'size-2.5 rounded-sm'} style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  )
}

/** Tooltip body shared by the charts: title + rows of swatch, name, value (text stays in text colors). */
export function TipBox({ title, rows }: { title: string; rows: { label: string; value: string | number; color?: string }[] }) {
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-ink">{title}</p>
      {rows.map(r => (
        <p key={r.label} className="flex items-center gap-2 text-muted">
          {r.color && <span aria-hidden className="size-2 rounded-sm" style={{ background: r.color }} />}
          <span className="flex-1">{r.label}</span>
          <span className="font-semibold text-ink tabular-nums">{r.value}</span>
        </p>
      ))}
    </div>
  )
}
