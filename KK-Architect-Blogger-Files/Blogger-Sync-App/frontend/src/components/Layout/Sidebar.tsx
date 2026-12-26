import { useState } from 'react'
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeftRight, ChevronDown, ChevronRight, FileText, FolderTree, LayoutDashboard, Newspaper, Settings, Tags } from 'lucide-react'
import { useHierarchy } from '../../hooks/hierarchy'
import type { ContentStatus } from '../../types'
import { SyncStatusWidget } from './SyncStatusWidget'

const nav = [
  { to: '/', label: 'Dashboard', Icon: LayoutDashboard, end: true },
  { to: '/posts', label: 'Posts', Icon: Newspaper },
  { to: '/pages', label: 'Pages', Icon: FileText },
  { to: '/hierarchy', label: 'Hierarchy', Icon: FolderTree },
  { to: '/taxonomy', label: 'Taxonomy', Icon: Tags },
  { to: '/sync', label: 'Sync', Icon: ArrowLeftRight },
  { to: '/settings/blogger', label: 'Blogger settings', Icon: Settings },
]

const statusFilters: { label: string; value?: ContentStatus }[] = [
  { label: 'All' }, { label: 'Drafts', value: 'Draft' }, { label: 'Submitted', value: 'Submitted' }, { label: 'Published', value: 'Published' },
]

const itemClass = (active: boolean) =>
  `flex items-center gap-3 rounded-r-full py-2 pr-3 pl-5 text-sm font-semibold transition-colors ${
    active ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-black/5'}`

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { tree } = useHierarchy()
  const location = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const toggle = (k: string) => setOpen(o => ({ ...o, [k]: !o[k] }))

  // Filters apply to the list being viewed; from any other screen they open Posts.
  const listPath = location.pathname.startsWith('/pages') ? '/pages' : '/posts'
  const onList = location.pathname === '/posts' || location.pathname === '/pages'
  const go = (q: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(onList ? params : undefined)
    for (const k of ['categoryId', 'subCategoryId', 'topicId', 'page']) if (k in q) next.delete(k)
    for (const [k, v] of Object.entries(q)) v === undefined ? next.delete(k) : next.set(k, String(v))
    next.delete('page')
    navigate(`${listPath}?${next}`)
    onNavigate?.()
  }
  const current = (k: string, v: number) => onList && params.get(k) === String(v)
  const status = onList ? params.get('status') ?? undefined : undefined

  return (
    <nav className="flex h-full flex-col gap-5 overflow-y-auto py-4" aria-label="Main">
      <ul className="space-y-0.5 pr-3">
        {nav.map(({ to, label, Icon, end }) => (
          <li key={to}>
            <NavLink to={to} end={end} onClick={onNavigate} className={({ isActive }) => itemClass(isActive)}>
              <Icon className="size-[18px]" aria-hidden /> {label}
            </NavLink>
          </li>
        ))}
      </ul>

      <section className="px-5">
        <h2 className="mb-2 text-[11px] font-bold tracking-wider text-muted uppercase">Status</h2>
        <div className="flex flex-wrap gap-1.5">
          {statusFilters.map(f => {
            const active = onList && status === f.value
            return (
              <button key={f.label} onClick={() => go({ status: f.value })} aria-pressed={active}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  active ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-white text-ink hover:border-gray-400'}`}>
                {f.label}
              </button>
            )
          })}
        </div>
      </section>

      <section className="min-h-0 flex-1 px-3">
        <h2 className="mb-2 px-2 text-[11px] font-bold tracking-wider text-muted uppercase">Categories</h2>
        <ul className="space-y-0.5 text-sm">
          {tree.map(c => {
            const key = `c${c.id}`
            const total = c.counts.pages + c.counts.posts
            return (
              <li key={c.id}>
                <div className={`flex items-center rounded-md ${current('categoryId', c.id) ? 'bg-accent-soft text-accent' : 'hover:bg-black/5'}`}>
                  <button onClick={() => toggle(key)} className="p-1.5 text-muted" aria-label={`${open[key] ? 'Collapse' : 'Expand'} ${c.name}`} aria-expanded={!!open[key]}>
                    {open[key] ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  </button>
                  <button onClick={() => go({ categoryId: c.id })} className={`flex flex-1 items-center justify-between py-1.5 pr-2 text-left font-semibold ${c.isActive ? '' : 'opacity-50'}`}>
                    <span className="truncate">{c.name}</span>
                    <span className="text-xs font-normal text-muted tabular-nums">{total}</span>
                  </button>
                </div>
                {open[key] && (
                  <ul className="ml-5 border-l border-line pl-1">
                    {c.subCategories.map(s => {
                      const sk = `s${s.id}`
                      return (
                        <li key={s.id}>
                          <div className={`flex items-center rounded-md ${current('subCategoryId', s.id) ? 'bg-accent-soft text-accent' : 'hover:bg-black/5'}`}>
                            <button onClick={() => toggle(sk)} className="p-1 text-muted" aria-label={`${open[sk] ? 'Collapse' : 'Expand'} ${s.name}`} aria-expanded={!!open[sk]}>
                              {open[sk] ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                            </button>
                            <button onClick={() => go({ subCategoryId: s.id })} className="flex flex-1 items-center justify-between py-1 pr-2 text-left">
                              <span className="truncate">{s.name}</span>
                              <span className="text-xs text-muted tabular-nums">{s.counts.pages + s.counts.posts}</span>
                            </button>
                          </div>
                          {open[sk] && (
                            <ul className="ml-4 border-l border-line pl-1">
                              {s.topics.map(t => (
                                <li key={t.id}>
                                  <button onClick={() => go({ topicId: t.id })}
                                    className={`flex w-full items-center justify-between rounded-md py-1 pr-2 pl-2 text-left ${
                                      current('topicId', t.id) ? 'bg-accent-soft text-accent' : 'hover:bg-black/5'}`}>
                                    <span className="truncate">{t.name}</span>
                                    <span className="text-xs text-muted tabular-nums">{t.counts.pages + t.counts.posts}</span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <div className="px-4"><SyncStatusWidget /></div>
    </nav>
  )
}
