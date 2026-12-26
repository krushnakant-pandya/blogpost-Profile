import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Dashboard } from '../../types'
import { monthLabel } from '../../lib/format'
import { ChartCard, LegendKey, TipBox } from './ChartCard'
import { SERIES, STAGE, TEXT, nf } from './viz'

const axis = { tick: { fill: TEXT.secondary, fontSize: 12 }, axisLine: false, tickLine: false } as const
const cursor = { fill: 'rgba(0,0,0,0.04)' }

export function PostsPerMonthChart({ data }: { data: Dashboard['postsPerMonth'] }) {
  const rows = data.map(d => ({ ...d, label: monthLabel(d.month) }))
  const total = data.reduce((s, d) => s + d.count, 0)
  return (
    <ChartCard title="Posts published per month" subtitle={`Last 12 months · ${nf.format(total)} in total`}
      table={{ columns: ['Month', 'Posts'], rows: data.map(d => [d.month, d.count]) }}>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={rows} margin={{ top: 18, right: 4, left: -24, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={TEXT.grid} />
          <XAxis dataKey="label" {...axis} interval={1} />
          <YAxis {...axis} allowDecimals={false} />
          <Tooltip cursor={cursor} content={({ active, payload }) => active && payload?.length
            ? <TipBox title={payload[0].payload.month} rows={[{ label: 'Posts', value: payload[0].payload.count, color: SERIES.s1 }]} /> : null} />
          <Bar isAnimationActive={false} dataKey="count" fill={SERIES.s1} radius={[4, 4, 0, 0]} maxBarSize={28}>
            <LabelList dataKey="count" position="top" fill={TEXT.secondary} fontSize={11} formatter={(v: unknown) => (Number(v) ? String(v) : '')} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export function ContentByCategoryChart({ data }: { data: Dashboard['contentByCategory'] }) {
  const height = Math.max(160, data.length * 30 + 30)
  const stages = ['Draft', 'Submitted', 'Published'] as const
  const key = { Draft: 'draft', Submitted: 'submitted', Published: 'published' } as const
  return (
    <ChartCard title="Content by category" subtitle="Pages and posts, by workflow stage"
      legend={<LegendKey items={stages.map(s => ({ label: s, color: STAGE[s] }))} />}
      table={{ columns: ['Category', 'Draft', 'Submitted', 'Published'], rows: data.map(d => [d.category, d.draft, d.submitted, d.published]) }}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 0, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid horizontal={false} stroke={TEXT.grid} />
          <XAxis type="number" {...axis} allowDecimals={false} />
          <YAxis type="category" dataKey="category" {...axis} width={104} />
          <Tooltip cursor={cursor} content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const d = payload[0].payload as Dashboard['contentByCategory'][number]
            return <TipBox title={d.category} rows={stages.map(s => ({ label: s, value: d[key[s]], color: STAGE[s] }))} />
          }} />
          {stages.map((s, i) => (
            // 2px surface gap between stacked segments; only the outer end is rounded.
            <Bar isAnimationActive={false} key={s} dataKey={key[s]} stackId="a" fill={STAGE[s]} stroke="#fff" strokeWidth={2}
              radius={i === stages.length - 1 ? [0, 4, 4, 0] : 0} maxBarSize={18} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export function SyncActivityChart({ data }: { data: Dashboard['syncActivity'] }) {
  const rows = data.map(d => ({ ...d, label: new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) }))
  const failures = data.reduce((s, d) => s + d.failures, 0)
  const pushes = data.reduce((s, d) => s + d.pushes, 0)
  const pulls = data.reduce((s, d) => s + d.pulls, 0)
  return (
    <ChartCard title="Blogger sync activity"
      subtitle={`Last 30 days · ${nf.format(pushes)} pushed · ${nf.format(pulls)} pulled · ${nf.format(failures)} failed or conflicted`}
      legend={<LegendKey items={[{ label: 'Pushed', color: SERIES.s1, line: true }, { label: 'Pulled', color: SERIES.s2, line: true }]} />}
      table={{ columns: ['Date', 'Pushed', 'Pulled', 'Failed'], rows: data.filter(d => d.pushes + d.pulls + d.failures).map(d => [d.date, d.pushes, d.pulls, d.failures]) }}>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={rows} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={TEXT.grid} />
          <XAxis dataKey="label" {...axis} interval={6} />
          <YAxis {...axis} allowDecimals={false} />
          <Tooltip cursor={{ stroke: TEXT.secondary, strokeDasharray: '3 3' }} content={({ active, payload }) => {
            if (!active || !payload?.length) return null
            const d = payload[0].payload as (typeof rows)[number]
            return <TipBox title={d.label} rows={[
              { label: 'Pushed', value: d.pushes, color: SERIES.s1 }, { label: 'Pulled', value: d.pulls, color: SERIES.s2 },
              { label: 'Failed', value: d.failures }]} />
          }} />
          <Line isAnimationActive={false} type="linear" dataKey="pushes" stroke={SERIES.s1} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
          <Line isAnimationActive={false} type="linear" dataKey="pulls" stroke={SERIES.s2} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

export function TopTagsChart({ data }: { data: Dashboard['topTags'] }) {
  return (
    <ChartCard title="Most-used tags" subtitle="Top 10 across all posts"
      table={{ columns: ['Tag', 'Posts'], rows: data.map(d => [d.tag, d.count]) }}>
      {data.length === 0 ? <p className="py-10 text-center text-sm text-muted">No tags yet.</p> : (
        <ResponsiveContainer width="100%" height={Math.max(120, data.length * 26 + 10)}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 28, left: 0, bottom: 0 }} barCategoryGap="30%">
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="tag" {...axis} width={96} />
            <Tooltip cursor={cursor} content={({ active, payload }) => active && payload?.length
              ? <TipBox title={payload[0].payload.tag} rows={[{ label: 'Posts', value: payload[0].payload.count, color: SERIES.s1 }]} /> : null} />
            <Bar isAnimationActive={false} dataKey="count" fill={SERIES.s1} radius={[0, 4, 4, 0]} maxBarSize={16}>
              <LabelList dataKey="count" position="right" fill={TEXT.secondary} fontSize={11} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  )
}

/** Draft → Submitted → Published as proportional bars (ordinal stages). */
export function WorkflowFunnel({ draft, submitted, published }: { draft: number; submitted: number; published: number }) {
  const max = Math.max(draft, submitted, published, 1)
  const stages = [
    { label: 'Draft', value: draft, color: STAGE.Draft, to: '/posts?status=Draft' },
    { label: 'Submitted', value: submitted, color: STAGE.Submitted, to: '/posts?status=Submitted' },
    { label: 'Published', value: published, color: STAGE.Published, to: '/posts?status=Published' },
  ]
  return (
    <ChartCard title="Workflow" subtitle="Pages and posts at each stage"
      table={{ columns: ['Stage', 'Items'], rows: stages.map(s => [s.label, s.value]) }}>
      <ul className="space-y-3 pt-1">
        {stages.map(s => (
          <li key={s.label} title={`${s.label}: ${s.value}`}>
            <div className="mb-1 flex justify-between text-xs"><span className="text-muted">{s.label}</span><span className="font-semibold text-ink tabular-nums">{s.value}</span></div>
            <div className="h-3 rounded bg-[#f3f3f3]">
              <div className="h-3 rounded" style={{ width: `${(s.value / max) * 100}%`, background: s.color, minWidth: s.value ? 6 : 0 }} />
            </div>
          </li>
        ))}
      </ul>
    </ChartCard>
  )
}
