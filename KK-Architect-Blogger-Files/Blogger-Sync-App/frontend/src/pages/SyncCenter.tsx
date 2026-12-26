import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeftRight, CloudDownload, ExternalLink, RefreshCw, UploadCloud } from 'lucide-react'
import { pagesApi, postsApi, syncApi } from '../api'
import type { CompareState, ContentKind, SyncCompareItem } from '../types'
import { useAsync } from '../hooks/useAsync'
import { useHierarchy } from '../hooks/hierarchy'
import { useToast } from '../hooks/toast'
import { formatDateTime, plural, shortPath, timeAgo } from '../lib/format'
import { Button, Card, EmptyState, ErrorBox, IconButton, PageHeader, Spinner } from '../components/common/ui'
import { CompareBadge, StatusBadge, compareLabel } from '../components/common/badges'
import { ConfirmDialog } from '../components/common/Modal'

type Direction = 'push' | 'pull'
type StateFilter = CompareState | 'All'

const stateFilters: { value: StateFilter; hint: string }[] = [
  { value: 'All', hint: 'Everything in the app and on Blogger' },
  { value: 'Synced', hint: 'Same here and on Blogger' },
  { value: 'Local', hint: 'Only in the app, or changed here and not pushed' },
  { value: 'BlogOnly', hint: 'On Blogger, not in the app yet' },
  { value: 'BlogChanged', hint: 'Changed on Blogger, not pulled yet' },
  { value: 'Conflict', hint: 'Changed on both sides' },
]

const key = (i: SyncCompareItem) => `${i.kind}:${i.localId ?? ''}:${i.bloggerId ?? ''}`
const canPush = (i: SyncCompareItem) => i.localId !== null
const canPull = (i: SyncCompareItem) => i.bloggerId !== null && !(i.localId !== null && i.detail.startsWith('Not found on Blogger'))
/** A push or pull that would replace changes made on the other side needs a confirm. */
const overwrites = (i: SyncCompareItem, d: Direction) =>
  i.state === 'Conflict' || (d === 'push' ? i.state === 'BlogChanged' : i.state === 'Local' && i.bloggerId !== null)

/** Compares the app with Blogger and offers manual push (app → Blogger) and pull (Blogger → app) per item. */
export function SyncCenter() {
  const toast = useToast()
  const { status, refresh, refreshStatus } = useHierarchy()
  const connected = !!status?.connected && status.blogIdVerified
  const { data, error, loading, reload } = useAsync(() => (connected ? syncApi.compare() : Promise.resolve(undefined)), [connected])
  const [state, setState] = useState<StateFilter>('All')
  const [kind, setKind] = useState<ContentKind | 'all'>('all')
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ direction: Direction; items: SyncCompareItem[] } | null>(null)

  const items = useMemo(() => (data?.items ?? [])
    .filter(i => (state === 'All' || i.state === state) && (kind === 'all' || i.kind === kind)), [data, state, kind])
  const count = (s: StateFilter) => (data?.items ?? []).filter(i => (s === 'All' || i.state === s) && (kind === 'all' || i.kind === kind)).length
  const chosen = items.filter(i => selected.includes(key(i)))
  const pushable = chosen.filter(canPush)
  const pullable = chosen.filter(canPull)
  const allSelected = items.length > 0 && items.every(i => selected.includes(key(i)))
  const toggle = (k: string) => setSelected(s => (s.includes(k) ? s.filter(x => x !== k) : [...s, k]))

  /** Runs one push or pull; returns an error message, or null on success. */
  const runOne = async (i: SyncCompareItem, d: Direction): Promise<string | null> => {
    try {
      if (d === 'pull') { await syncApi.pull(i.kind, i.bloggerId!); return null }
      const r = await (i.kind === 'post' ? postsApi.sync(i.localId!) : pagesApi.sync(i.localId!))
      return r.syncState === 'Synced' ? null : r.syncError ?? 'Blogger is not connected.'
    } catch (e) { return (e as Error).message }
  }

  const run = async (list: SyncCompareItem[], d: Direction) => {
    setBusy(list.length === 1 ? key(list[0]) + d : 'bulk')
    const failures: string[] = []
    for (const i of list) {
      const err = await runOne(i, d)
      if (err) failures.push(`“${i.title}”: ${err}`)
    }
    const done = list.length - failures.length
    const verb = d === 'push' ? 'Pushed to Blogger' : 'Pulled from Blogger'
    if (failures.length === 0) toast(list.length === 1 ? `${verb}: “${list[0].title}”.` : `${verb}: ${plural(done, 'item')}.`)
    else toast(`${done ? `${verb}: ${plural(done, 'item')}. ` : ''}Failed: ${failures.join(' · ')}`, 'error')
    setSelected([])
    setBusy(null)
    await reload()
    void refresh(); void refreshStatus()
  }

  const ask = (list: SyncCompareItem[], d: Direction) =>
    list.length > 1 || list.some(i => overwrites(i, d)) ? setConfirm({ direction: d, items: list }) : void run(list, d)

  if (!status) return <Spinner />
  if (!connected) {
    return (
      <div>
        <PageHeader title="Sync with Blogger" />
        <Card>
          <EmptyState icon={<ArrowLeftRight className="size-10" />} title="Blogger is not connected">
            Connect your Google account and check the Blog ID in <Link to="/settings/blogger" className="text-brand hover:underline">Blogger settings</Link>,
            then come back to compare the app with your blog.
          </EmptyState>
        </Card>
      </div>
    )
  }

  const overwriteCount = confirm ? confirm.items.filter(i => overwrites(i, confirm.direction)).length : 0

  return (
    <div>
      <PageHeader title="Sync with Blogger"
        subtitle={<>Compares the app with <strong>{status.blogName}</strong>. Push sends an item from the app to Blogger; pull brings it from Blogger into the app.</>}
        actions={<Button icon={<RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />} disabled={loading || busy !== null}
          onClick={() => void reload()}>Check again</Button>} />

      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <Spinner label="Reading your blog…" /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6" role="group" aria-label="Filter by sync state">
            {stateFilters.map(f => {
              const active = state === f.value
              return (
                <button key={f.value} onClick={() => { setState(f.value); setSelected([]) }} aria-pressed={active} title={f.hint}
                  className={`rounded-xl border bg-white px-4 py-3 text-left transition-colors ${active ? 'border-accent ring-1 ring-accent' : 'border-line hover:border-gray-400'}`}>
                  <span className="block text-xs font-semibold text-muted">{f.value === 'All' ? 'All' : compareLabel(f.value)}</span>
                  <span className="text-2xl font-bold text-ink tabular-nums">{count(f.value)}</span>
                </button>
              )
            })}
          </div>

          <Card>
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 text-sm">
              <div className="inline-flex rounded-md border border-line p-0.5" role="group" aria-label="Filter by type">
                {(['all', 'post', 'page'] as const).map(k => (
                  <button key={k} onClick={() => { setKind(k); setSelected([]) }} aria-pressed={kind === k}
                    className={`rounded px-3 py-1 text-xs font-semibold ${kind === k ? 'bg-brand text-white' : 'text-ink hover:bg-black/5'}`}>
                    {k === 'all' ? 'Posts and pages' : k === 'post' ? 'Posts' : 'Pages'}
                  </button>
                ))}
              </div>
              <span className="ml-auto text-xs text-muted" title={formatDateTime(data.checkedAt)}>Checked {timeAgo(data.checkedAt)}</span>
            </div>

            {selected.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 border-b border-line bg-brand-soft px-4 py-2 text-sm">
                <span className="font-semibold">{selected.length} selected</span>
                <Button icon={<UploadCloud className="size-4" />} disabled={!pushable.length || busy !== null}
                  onClick={() => ask(pushable, 'push')}>Push {pushable.length || ''} to Blogger</Button>
                <Button icon={<CloudDownload className="size-4" />} disabled={!pullable.length || busy !== null}
                  onClick={() => ask(pullable, 'pull')}>Pull {pullable.length || ''} from Blogger</Button>
                <button className="text-muted hover:text-ink" onClick={() => setSelected([])}>Clear</button>
                {busy === 'bulk' && <span className="text-xs text-muted">Working…</span>}
              </div>
            )}

            {items.length === 0 ? (
              <EmptyState icon={<ArrowLeftRight className="size-10" />} title="Nothing in this group" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] text-sm">
                  <thead className="bg-[#fafafa] text-left text-xs font-semibold tracking-wide text-muted uppercase">
                    <tr>
                      <th className="w-10 px-4 py-2.5"><input type="checkbox" aria-label="Select all" checked={allSelected}
                        onChange={() => setSelected(allSelected ? [] : items.map(key))} /></th>
                      <th className="px-2 py-2.5">Title</th>
                      <th className="px-2 py-2.5">Sync</th>
                      <th className="px-2 py-2.5">In the app</th>
                      <th className="px-2 py-2.5">On Blogger</th>
                      <th className="px-4 py-2.5 text-right">Push / Pull</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {items.map(i => {
                      const k = key(i)
                      return (
                        <tr key={k} className={`hover:bg-[#fafcff] ${selected.includes(k) ? 'bg-brand-soft/50' : ''}`}>
                          <td className="px-4 py-3 align-top"><input type="checkbox" aria-label={`Select ${i.title}`} checked={selected.includes(k)} onChange={() => toggle(k)} /></td>
                          <td className="max-w-[320px] px-2 py-3 align-top">
                            <span className="mr-1.5 rounded bg-[#f3f3f3] px-1.5 py-0.5 text-[11px] font-semibold text-muted uppercase">{i.kind}</span>
                            {i.localId !== null
                              ? <Link to={`/${i.kind}s/${i.localId}`} className="font-semibold text-ink hover:text-brand">{i.title}</Link>
                              : <span className="font-semibold text-ink">{i.title}</span>}
                            {i.path && <p className="mt-0.5 text-xs text-muted">{shortPath(i.path)}</p>}
                          </td>
                          <td className="px-2 py-3 align-top">
                            <CompareBadge state={i.state} />
                            <p className="mt-1 max-w-[260px] text-xs text-muted">{i.detail}</p>
                          </td>
                          <td className="px-2 py-3 align-top text-xs text-muted">
                            {i.localStatus ? <><StatusBadge status={i.localStatus} /><p className="mt-1" title={formatDateTime(i.localUpdatedAt)}>Edited {timeAgo(i.localUpdatedAt)}</p></> : '—'}
                          </td>
                          <td className="px-2 py-3 align-top text-xs text-muted">
                            {i.blogIsDraft === null ? '—' : <>
                              <span className="font-semibold text-ink">{i.blogIsDraft ? 'Draft' : 'Live'}</span>
                              <p className="mt-1" title={formatDateTime(i.blogUpdatedAt)}>Updated {timeAgo(i.blogUpdatedAt)}</p>
                            </>}
                          </td>
                          <td className="px-4 py-2 align-top">
                            <div className="flex justify-end gap-0.5">
                              <IconButton label="Push to Blogger" disabled={!canPush(i) || busy !== null} onClick={() => ask([i], 'push')}>
                                <UploadCloud className={`size-4 ${busy === k + 'push' ? 'animate-pulse text-brand' : ''}`} />
                              </IconButton>
                              <IconButton label="Pull from Blogger" disabled={!canPull(i) || busy !== null} onClick={() => ask([i], 'pull')}>
                                <CloudDownload className={`size-4 ${busy === k + 'pull' ? 'animate-pulse text-brand' : ''}`} />
                              </IconButton>
                              {i.bloggerUrl
                                ? <a href={i.bloggerUrl} target="_blank" rel="noreferrer" aria-label="View on Blogger" title="View on Blogger"
                                    className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-black/5 hover:text-ink"><ExternalLink className="size-4" /></a>
                                : <span className="size-8" />}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      <ConfirmDialog open={!!confirm} title={confirm?.direction === 'push' ? 'Push to Blogger?' : 'Pull from Blogger?'}
        confirmLabel={confirm?.direction === 'push' ? 'Push' : 'Pull'} danger={overwriteCount > 0}
        onClose={() => setConfirm(null)} onConfirm={() => { const c = confirm!; setConfirm(null); void run(c.items, c.direction) }}
        message={confirm && <>
          <p>{confirm.direction === 'push'
            ? <>Sends {confirm.items.length === 1 ? `“${confirm.items[0].title}”` : plural(confirm.items.length, 'item')} from the app to your blog. Published items go live; drafts stay drafts on Blogger.</>
            : <>Copies {confirm.items.length === 1 ? `“${confirm.items[0].title}”` : plural(confirm.items.length, 'item')} from your blog into the app. Items already in the app keep their place in the hierarchy.</>}</p>
          {overwriteCount > 0 && <p className="font-semibold text-red-700">
            {confirm.direction === 'push'
              ? `${plural(overwriteCount, 'item')} also changed on Blogger. Those Blogger changes will be replaced.`
              : `${plural(overwriteCount, 'item')} also changed in the app. Those local changes will be replaced.`}
          </p>}
        </>} />
    </div>
  )
}
