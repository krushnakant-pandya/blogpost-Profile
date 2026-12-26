import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowDown, ArrowUp, CloudDownload, Eye, FileText, FolderInput, Pencil, RefreshCw, UploadCloud } from 'lucide-react'
import { pagesApi, syncApi } from '../api'
import type { PageListItem } from '../types'
import { useAsync } from '../hooks/useAsync'
import { shortPath } from '../lib/format'
import { useHierarchy } from '../hooks/hierarchy'
import { useToast } from '../hooks/toast'
import { Button, Card, EmptyState, ErrorBox, IconButton, PageHeader, Spinner } from '../components/common/ui'
import { StatusBadge, SyncIndicator } from '../components/common/badges'
import { ConfirmDialog } from '../components/common/Modal'
import { MoveDialog } from '../components/common/MoveDialog'
import { PreviewModal, type PreviewData } from '../components/Editor/PreviewModal'
import { FilterBar, useListFilters } from './listing'

export function PagesList() {
  const lf = useListFilters()
  const { filters } = lf
  const navigate = useNavigate()
  const toast = useToast()
  const { refresh, refreshStatus } = useHierarchy()
  const { search, status, categoryId, subCategoryId, topicId } = filters
  const { data, error, loading, reload, setData } = useAsync(
    () => pagesApi.list({ search, status, categoryId, subCategoryId, topicId }), [search, status, categoryId, subCategoryId, topicId])
  const [selected, setSelected] = useState<number[]>([])
  const [moveOpen, setMoveOpen] = useState(false)
  const [publish, setPublish] = useState<PageListItem | null>(null)
  const [pull, setPull] = useState<PageListItem | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [preview, setPreview] = useState<PreviewData | null>(null)

  // Group by topic: Display order applies within a topic.
  const groups = useMemo(() => {
    const m = new Map<number, { path: string; items: PageListItem[] }>()
    for (const p of data ?? []) {
      const g = m.get(p.path.topicId) ?? { path: shortPath(p.path.display), items: [] }
      g.items.push(p); m.set(p.path.topicId, g)
    }
    return [...m.entries()]
  }, [data])

  const after = () => { void reload(); void refresh(); void refreshStatus() }
  const toggle = (id: number) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])

  const move = async (topicItems: PageListItem[], index: number, dir: -1 | 1) => {
    const ids = topicItems.map(i => i.id)
    const j = index + dir
    ;[ids[index], ids[j]] = [ids[j], ids[index]]
    // Swap the two rows in place, keeping every other row where it is.
    setData(d => {
      if (!d) return d
      const byId = new Map(d.map(p => [p.id, p]))
      const slots = d.flatMap((p, k) => (ids.includes(p.id) ? [k] : []))
      const next = [...d]
      slots.forEach((slot, k) => { next[slot] = { ...byId.get(ids[k])!, displayOrder: k + 1 } })
      return next
    })
    try { await pagesApi.reorder(ids) } catch (e) { toast((e as Error).message, 'error'); void reload() }
  }

  const doPublish = async (p: PageListItem) => {
    setBusyId(p.id)
    try {
      const d = await pagesApi.transition(p.id, 'publish')
      toast(d.syncState === 'Synced' ? 'Published and synced to Blogger.' : d.syncState === 'Error'
        ? `Published here, but Blogger sync failed: ${d.syncError}` : 'Published here. Connect Blogger to push it.',
        d.syncState === 'Error' ? 'error' : d.syncState === 'Synced' ? 'success' : 'info')
      after()
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusyId(null) }
  }
  const doSync = async (p: PageListItem) => {
    setBusyId(p.id)
    try {
      const d = await pagesApi.sync(p.id)
      toast(d.syncState === 'Error' ? `Push failed: ${d.syncError}` : d.syncState === 'Synced' ? 'Pushed to Blogger.' : 'Not pushed: Blogger is not connected.',
        d.syncState === 'Error' ? 'error' : d.syncState === 'Synced' ? 'success' : 'info')
      after()
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusyId(null) }
  }
  const doPull = async (p: PageListItem) => {
    setBusyId(p.id)
    try {
      await syncApi.pull('page', p.bloggerId!)
      toast(`Pulled from Blogger: “${p.title}”.`)
      after()
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusyId(null) }
  }
  const openPreview = async (p: PageListItem) => {
    const d = await pagesApi.get(p.id)
    setPreview({ kind: 'page', title: d.title, html: d.contentHtml, labels: [], summary: d.summary,
      path: [d.path.categoryName, d.path.subCategoryName, d.path.topicName] })
  }

  return (
    <div>
      <PageHeader title="Pages" subtitle="Evergreen documentation. Each page maps to a Blogger page; order is kept per topic."
        actions={<Button variant="accent" onClick={() => navigate('/pages/new' + (filters.topicId ? `?topicId=${filters.topicId}` : ''))}>New page</Button>} />
      <Card>
        <FilterBar {...lf} />
        {selected.length > 0 && (
          <div className="flex items-center gap-3 border-b border-line bg-brand-soft px-4 py-2 text-sm">
            <span className="font-semibold">{selected.length} selected</span>
            <Button icon={<FolderInput className="size-4" />} onClick={() => setMoveOpen(true)}>Move to topic</Button>
            <button className="text-muted hover:text-ink" onClick={() => setSelected([])}>Clear</button>
          </div>
        )}
        {error ? <div className="p-4"><ErrorBox error={error} onRetry={reload} /></div>
          : loading && !data ? <Spinner />
          : groups.length === 0 ? (
            <EmptyState icon={<FileText className="size-10" />} title="No pages match">
              Change the filters, or <Link className="text-brand hover:underline" to="/pages/new">create a page</Link>.
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-sm">
                <thead className="bg-[#fafafa] text-left text-xs font-semibold tracking-wide text-muted uppercase">
                  <tr>
                    <th className="w-10 px-4 py-2.5"><span className="sr-only">Select</span></th>
                    <th className="w-20 px-2 py-2.5">Order</th>
                    <th className="px-2 py-2.5">Title</th>
                    <th className="px-2 py-2.5">Status</th>
                    <th className="px-2 py-2.5">Blogger</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                {groups.map(([tid, g]) => (
                  <tbody key={tid} className="divide-y divide-line border-t border-line">
                    <tr className="bg-[#fcfcfc]"><th colSpan={6} className="px-4 py-2 text-left text-xs font-semibold text-muted">{g.path}</th></tr>
                    {g.items.map((p, i) => (
                      <tr key={p.id} className={`hover:bg-[#fafcff] ${selected.includes(p.id) ? 'bg-brand-soft/50' : ''}`}>
                        <td className="px-4 py-3"><input type="checkbox" aria-label={`Select ${p.title}`} checked={selected.includes(p.id)} onChange={() => toggle(p.id)} /></td>
                        <td className="px-2 py-2">
                          <div className="flex items-center gap-0.5">
                            <span className="w-6 text-center text-xs text-muted tabular-nums">{p.displayOrder}</span>
                            <IconButton label="Move up" disabled={i === 0} onClick={() => void move(g.items, i, -1)}><ArrowUp className="size-3.5" /></IconButton>
                            <IconButton label="Move down" disabled={i === g.items.length - 1} onClick={() => void move(g.items, i, 1)}><ArrowDown className="size-3.5" /></IconButton>
                          </div>
                        </td>
                        <td className="max-w-[380px] px-2 py-3">
                          <Link to={`/pages/${p.id}`} className="font-semibold text-ink hover:text-brand">{p.title}</Link>
                          {p.summary && <p className="mt-0.5 line-clamp-1 text-xs text-muted">{p.summary}</p>}
                        </td>
                        <td className="px-2 py-3"><StatusBadge status={p.status} /></td>
                        <td className="px-2 py-3"><SyncIndicator compact state={p.syncState} lastSyncedAt={p.lastSyncedAt} error={p.syncError} /></td>
                        <td className="px-4 py-2">
                          <div className="flex justify-end gap-0.5">
                            <IconButton label="Edit" onClick={() => navigate(`/pages/${p.id}`)}><Pencil className="size-4" /></IconButton>
                            <IconButton label="Preview" onClick={() => void openPreview(p)}><Eye className="size-4" /></IconButton>
                            {p.status !== 'Published'
                              ? <IconButton label="Publish" disabled={busyId === p.id} onClick={() => setPublish(p)}><UploadCloud className="size-4" /></IconButton>
                              : <IconButton label="Push to Blogger" disabled={busyId === p.id} onClick={() => void doSync(p)}>
                                  <RefreshCw className={`size-4 ${busyId === p.id ? 'animate-spin' : ''}`} /></IconButton>}
                            {p.bloggerId && <IconButton label="Pull from Blogger (replaces the copy here)" disabled={busyId === p.id} onClick={() => setPull(p)}>
                              <CloudDownload className="size-4" /></IconButton>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          )}
      </Card>

      <MoveDialog open={moveOpen} count={selected.length} kind="page" onClose={() => setMoveOpen(false)}
        onMove={async tid => {
          const r = await pagesApi.move(selected, tid)
          toast(`Moved ${r.moved}.${r.resyncNeeded ? ` ${r.resyncNeeded} need a push to Blogger.` : ''}`)
          setSelected([]); after()
        }} />
      <ConfirmDialog open={!!publish} title="Publish now?" confirmLabel="Publish" onClose={() => setPublish(null)}
        onConfirm={() => { const p = publish!; setPublish(null); void doPublish(p) }}
        message={<p>“{publish?.title}” goes live on your Blogger site straight away.</p>} />
      <ConfirmDialog open={!!pull} title="Pull from Blogger?" confirmLabel="Pull" onClose={() => setPull(null)}
        onConfirm={() => { const p = pull!; setPull(null); void doPull(p) }}
        message={<p>The title and content of “{pull?.title}” here are replaced with the version on Blogger. Its place in the hierarchy stays the same.</p>} />
      <PreviewModal data={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
