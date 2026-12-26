import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { CloudDownload, Eye, FolderInput, Newspaper, Pencil, RefreshCw, UploadCloud } from 'lucide-react'
import { postsApi, syncApi } from '../api'
import type { PostListItem } from '../types'
import { useAsync } from '../hooks/useAsync'
import { useHierarchy } from '../hooks/hierarchy'
import { useToast } from '../hooks/toast'
import { formatDate, shortPath } from '../lib/format'
import { Button, Card, EmptyState, ErrorBox, IconButton, PageHeader, Spinner, inputClass } from '../components/common/ui'
import { StatusBadge, SyncIndicator } from '../components/common/badges'
import { Pagination } from '../components/common/Pagination'
import { ConfirmDialog } from '../components/common/Modal'
import { MoveDialog } from '../components/common/MoveDialog'
import { PreviewModal, type PreviewData } from '../components/Editor/PreviewModal'
import { FilterBar, useListFilters } from './listing'

export function PostsList() {
  const lf = useListFilters()
  const { filters, update } = lf
  const navigate = useNavigate()
  const toast = useToast()
  const { refresh, refreshStatus } = useHierarchy()
  const { data, error, loading, reload } = useAsync(() => postsApi.list({ ...filters, pageSize: 20 }), [JSON.stringify(filters)])
  const { data: tags } = useAsync(() => postsApi.tags(), [])
  const [selected, setSelected] = useState<number[]>([])
  const [moveOpen, setMoveOpen] = useState(false)
  const [publish, setPublish] = useState<PostListItem | null>(null)
  const [pull, setPull] = useState<PostListItem | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [preview, setPreview] = useState<PreviewData | null>(null)

  const items = data?.items ?? []
  const allSelected = items.length > 0 && items.every(i => selected.includes(i.id))
  const toggle = (id: number) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])

  const after = () => { void reload(); void refresh(); void refreshStatus() }

  const doPublish = async (p: PostListItem) => {
    setBusyId(p.id)
    try {
      const d = await postsApi.transition(p.id, 'publish')
      toast(d.syncState === 'Synced' ? 'Published and synced to Blogger.' : d.syncState === 'Error'
        ? `Published here, but Blogger sync failed: ${d.syncError}` : 'Published here. Connect Blogger to push it.',
        d.syncState === 'Error' ? 'error' : d.syncState === 'Synced' ? 'success' : 'info')
      after()
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusyId(null) }
  }
  const doSync = async (p: PostListItem) => {
    setBusyId(p.id)
    try {
      const d = await postsApi.sync(p.id)
      toast(d.syncState === 'Error' ? `Push failed: ${d.syncError}` : d.syncState === 'Synced' ? 'Pushed to Blogger.' : 'Not pushed: Blogger is not connected.',
        d.syncState === 'Error' ? 'error' : d.syncState === 'Synced' ? 'success' : 'info')
      after()
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusyId(null) }
  }
  const doPull = async (p: PostListItem) => {
    setBusyId(p.id)
    try {
      await syncApi.pull('post', p.bloggerId!)
      toast(`Pulled from Blogger: “${p.title}”.`)
      after()
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusyId(null) }
  }
  const openPreview = async (p: PostListItem) => {
    const d = await postsApi.get(p.id)
    setPreview({ kind: 'post', title: d.title, html: d.contentHtml, labels: d.labels, date: d.publishedAt,
      path: [d.path.categoryName, d.path.subCategoryName, d.path.topicName] })
  }

  return (
    <div>
      <PageHeader title="Posts" subtitle="Articles and updates. Publishing pushes them to Blogger with their hierarchy as labels."
        actions={<Button variant="accent" onClick={() => navigate('/posts/new' + (filters.topicId ? `?topicId=${filters.topicId}` : ''))}>New post</Button>} />

      <Card>
        <FilterBar {...lf} extra={
          <select aria-label="Filter by tag" className={`${inputClass.replace('w-full', '')} w-44`} value={filters.tag ?? ''} onChange={e => update({ tag: e.target.value })}>
            <option value="">All tags</option>
            {tags?.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        } />

        {selected.length > 0 && (
          <div className="flex items-center gap-3 border-b border-line bg-brand-soft px-4 py-2 text-sm">
            <span className="font-semibold">{selected.length} selected</span>
            <Button icon={<FolderInput className="size-4" />} onClick={() => setMoveOpen(true)}>Move to topic</Button>
            <button className="text-muted hover:text-ink" onClick={() => setSelected([])}>Clear</button>
          </div>
        )}

        {error ? <div className="p-4"><ErrorBox error={error} onRetry={reload} /></div>
          : loading && !data ? <Spinner />
          : items.length === 0 ? (
            <EmptyState icon={<Newspaper className="size-10" />} title="No posts match">
              Change the filters, or <Link className="text-brand hover:underline" to="/posts/new">write a new post</Link>.
            </EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-sm">
                <thead className="bg-[#fafafa] text-left text-xs font-semibold tracking-wide text-muted uppercase">
                  <tr>
                    <th className="w-10 px-4 py-2.5"><input type="checkbox" aria-label="Select all" checked={allSelected}
                      onChange={() => setSelected(allSelected ? [] : items.map(i => i.id))} /></th>
                    <th className="px-2 py-2.5">Title</th>
                    <th className="px-2 py-2.5">Hierarchy</th>
                    <th className="px-2 py-2.5">Tags</th>
                    <th className="px-2 py-2.5">Status</th>
                    <th className="px-2 py-2.5">Published</th>
                    <th className="px-2 py-2.5">Blogger</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map(p => (
                    <tr key={p.id} className={`hover:bg-[#fafcff] ${selected.includes(p.id) ? 'bg-brand-soft/50' : ''}`}>
                      <td className="px-4 py-3 align-top"><input type="checkbox" aria-label={`Select ${p.title}`} checked={selected.includes(p.id)} onChange={() => toggle(p.id)} /></td>
                      <td className="max-w-[320px] px-2 py-3 align-top">
                        <Link to={`/posts/${p.id}`} className="font-semibold text-ink hover:text-brand">{p.title}</Link>
                        {p.excerpt && <p className="mt-0.5 line-clamp-1 text-xs text-muted">{p.excerpt}</p>}
                      </td>
                      <td className="px-2 py-3 align-top text-xs text-muted">{shortPath(p.path.display)}</td>
                      <td className="px-2 py-3 align-top">
                        <div className="flex max-w-[180px] flex-wrap gap-1">
                          {p.tags.map(t => (
                            <button key={t} onClick={() => update({ tag: t })} className="rounded bg-[#f3f3f3] px-1.5 py-0.5 text-xs hover:bg-brand-soft">{t}</button>
                          ))}
                        </div>
                      </td>
                      <td className="px-2 py-3 align-top"><StatusBadge status={p.status} /></td>
                      <td className="px-2 py-3 align-top text-xs whitespace-nowrap text-muted">{formatDate(p.publishedAt)}</td>
                      <td className="px-2 py-3 align-top"><SyncIndicator compact state={p.syncState} lastSyncedAt={p.lastSyncedAt} error={p.syncError} /></td>
                      <td className="px-4 py-2 align-top">
                        <div className="flex justify-end gap-0.5">
                          <IconButton label="Edit" onClick={() => navigate(`/posts/${p.id}`)}><Pencil className="size-4" /></IconButton>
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
              </table>
            </div>
          )}
        {data && <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onPage={p => update({ page: p })} />}
      </Card>

      <MoveDialog open={moveOpen} count={selected.length} kind="post" onClose={() => setMoveOpen(false)}
        onMove={async topicId => {
          const r = await postsApi.move(selected, topicId)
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
