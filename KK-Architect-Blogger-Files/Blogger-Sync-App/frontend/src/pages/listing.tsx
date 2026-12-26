import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Search, X } from 'lucide-react'
import { useHierarchy } from '../hooks/hierarchy'
import type { ContentStatus } from '../types'
import { inputClass } from '../components/common/ui'

/** Filters kept in the URL so the sidebar tree and status chips drive the lists. */
export function useListFilters() {
  const [params, setParams] = useSearchParams()
  const num = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined)
  const filters = {
    status: (params.get('status') as ContentStatus | null) ?? undefined,
    categoryId: num('categoryId'),
    subCategoryId: num('subCategoryId'),
    topicId: num('topicId'),
    search: params.get('search') ?? undefined,
    tag: params.get('tag') ?? undefined,
    page: num('page') ?? 1,
  }
  const update = (patch: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) v === undefined || v === '' ? next.delete(k) : next.set(k, String(v))
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
  }
  return { filters, update, clear: () => setParams({}, { replace: true }) }
}

/** Search box + chips for the active hierarchy/status filters. */
export function FilterBar({ filters, update, clear, extra }: ReturnType<typeof useListFilters> & { extra?: React.ReactNode }) {
  const { tree } = useHierarchy()
  const [text, setText] = useState(filters.search ?? '')
  useEffect(() => setText(filters.search ?? ''), [filters.search])
  useEffect(() => {
    const t = setTimeout(() => { if ((filters.search ?? '') !== text) update({ search: text }) }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  const chips: { key: string; label: string }[] = []
  if (filters.status) chips.push({ key: 'status', label: filters.status })
  const cat = tree.find(c => c.id === filters.categoryId)
  if (cat) chips.push({ key: 'categoryId', label: cat.name })
  for (const c of tree) for (const s of c.subCategories) {
    if (s.id === filters.subCategoryId) chips.push({ key: 'subCategoryId', label: `${c.name} › ${s.name}` })
    for (const t of s.topics) if (t.id === filters.topicId) chips.push({ key: 'topicId', label: `${c.name} › ${s.name} › ${t.name}` })
  }
  if (filters.tag) chips.push({ key: 'tag', label: `#${filters.tag}` })

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
      <div className="relative w-full max-w-xs">
        <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-gray-400" aria-hidden />
        <input type="search" value={text} onChange={e => setText(e.target.value)} placeholder="Search titles and text"
          aria-label="Search" className={`${inputClass} pl-8`} />
      </div>
      {extra}
      {chips.map(c => (
        <span key={c.key} className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
          {c.label}
          <button onClick={() => update({ [c.key]: undefined })} aria-label={`Remove filter ${c.label}`}><X className="size-3" /></button>
        </span>
      ))}
      {chips.length > 1 && <button onClick={clear} className="text-xs font-semibold text-muted hover:text-ink">Clear all</button>}
    </div>
  )
}
