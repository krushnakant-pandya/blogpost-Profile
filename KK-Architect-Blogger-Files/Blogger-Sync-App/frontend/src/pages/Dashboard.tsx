import { useState } from 'react'
import { Link } from 'react-router'
import { CircleAlert, Clock, Eye, Inbox, RefreshCw, Sparkles } from 'lucide-react'
import { dashboardApi, pagesApi, postsApi } from '../api'
import type { ItemRef } from '../types'
import { useAsync } from '../hooks/useAsync'
import { useHierarchy } from '../hooks/hierarchy'
import { useToast } from '../hooks/toast'
import { shortPath, timeAgo } from '../lib/format'
import { Button, Card, ErrorBox, IconButton, PageHeader, Spinner } from '../components/common/ui'
import { StatusBadge } from '../components/common/badges'
import { KpiTile } from '../components/dashboard/KpiTile'
import { ContentByCategoryChart, PostsPerMonthChart, SyncActivityChart, TopTagsChart, WorkflowFunnel } from '../components/dashboard/Charts'
import { nf } from '../components/dashboard/viz'

function ItemList({ items, empty, action }: { items: ItemRef[]; empty: string; action?: (i: ItemRef) => React.ReactNode }) {
  if (!items.length) return <p className="px-5 py-6 text-sm text-muted">{empty}</p>
  return (
    <ul className="divide-y divide-line">
      {items.map(i => (
        <li key={`${i.kind}${i.id}`} className="flex items-center gap-3 px-5 py-2.5 text-sm">
          <div className="min-w-0 flex-1">
            <Link to={`/${i.kind}s/${i.id}`} className="block truncate font-semibold hover:text-brand">{i.title}</Link>
            <p className="truncate text-xs text-muted">{i.kind === 'post' ? 'Post' : 'Page'} · {shortPath(i.path)} · {timeAgo(i.updatedAt)}</p>
            {i.syncError && <p className="truncate text-xs text-red-700" title={i.syncError}>{i.syncError}</p>}
          </div>
          {action ? action(i) : <StatusBadge status={i.status} />}
        </li>
      ))}
    </ul>
  )
}

export function Dashboard() {
  const { data, error, loading, reload } = useAsync(() => dashboardApi.get(), [])
  const toast = useToast()
  const { refreshStatus } = useHierarchy()
  const [retrying, setRetrying] = useState<string | null>(null)

  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (loading && !data) return <Spinner label="Loading dashboard…" />
  if (!data) return null
  const k = data.kpis
  const total = k.totalPages + k.totalPosts
  const syncedShare = total ? Math.round((k.synced / total) * 100) : 0

  const retry = async (i: ItemRef) => {
    setRetrying(`${i.kind}${i.id}`)
    try {
      const d = await (i.kind === 'post' ? postsApi.sync(i.id) : pagesApi.sync(i.id))
      toast(d.syncState === 'Synced' ? 'Synced to Blogger.' : `Still failing: ${d.syncError ?? 'not connected'}`, d.syncState === 'Synced' ? 'success' : 'error')
      void reload(); void refreshStatus()
    } catch (e) { toast((e as Error).message, 'error') } finally { setRetrying(null) }
  }

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Your knowledge base at a glance: content, workflow and Blogger sync."
        actions={<Button icon={<RefreshCw className="size-4" />} onClick={reload} busy={loading}>Refresh</Button>} />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiTile label="Content" value={nf.format(total)} hint={`${k.totalPosts} posts · ${k.totalPages} pages`} />
        <KpiTile label="Published" value={nf.format(k.published)} to="/posts?status=Published" />
        <KpiTile label="In review" value={nf.format(k.submitted)} to="/posts?status=Submitted" hint="Submitted, awaiting sign-off" />
        <KpiTile label="Drafts" value={nf.format(k.drafts)} to="/posts?status=Draft" />
        <KpiTile label="Posts, last 30 days" value={nf.format(k.postsLast30Days)}
          delta={{ value: k.postsLast30Days - k.postsPrevious30Days, label: 'vs previous 30 days' }} />
        {data.pageViews
          ? <KpiTile label="Blog page views" value={nf.format(data.pageViews.last30Days ?? 0)} icon={<Eye className="size-4" />}
              hint={`Last 30 days · ${nf.format(data.pageViews.allTime ?? 0)} all time`} />
          : <KpiTile label="Sync health" value={`${syncedShare}%`} to="/settings/blogger"
              hint={<span>{k.synced} synced · <span className={k.pending ? 'text-amber-700' : ''}>{k.pending} pending</span> · <span className={k.errors ? 'text-red-700' : ''}>{k.errors} failed</span></span>} />}
      </div>

      <div className="mb-6 grid gap-4 xl:grid-cols-3">
        <PostsPerMonthChart data={data.postsPerMonth} />
        <ContentByCategoryChart data={data.contentByCategory} />
        <WorkflowFunnel draft={k.drafts} submitted={k.submitted} published={k.published} />
        <SyncActivityChart data={data.syncActivity} />
        <TopTagsChart data={data.topTags} />
        <Card title={<span className="inline-flex items-center gap-2"><Sparkles className="size-4 text-brand" /> Content gaps</span>}>
          <p className="px-5 pt-3 text-xs text-muted">Active topics with nothing published yet.</p>
          {data.contentGaps.length === 0 ? <p className="px-5 py-6 text-sm text-muted">Every topic has published content.</p> : (
            <ul className="flex flex-wrap gap-1.5 px-5 py-3">
              {data.contentGaps.map(g => (
                <li key={g.topicId}>
                  <Link to={`/posts/new?topicId=${g.topicId}`} className="inline-block rounded-full border border-line px-2.5 py-1 text-xs hover:border-brand hover:text-brand"
                    title="Write a post for this topic">{shortPath(g.path)}</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <Card title={<span className="inline-flex items-center gap-2"><Clock className="size-4 text-amber-600" /> Awaiting review</span>}>
          <ItemList items={data.awaitingReview} empty="Nothing is waiting for review." />
        </Card>
        <Card title={<span className="inline-flex items-center gap-2"><CircleAlert className="size-4 text-red-600" /> Sync errors</span>}>
          <ItemList items={data.syncErrors} empty="No sync errors." action={i => (
            <IconButton label="Retry sync" disabled={retrying === `${i.kind}${i.id}`} onClick={() => void retry(i)}>
              <RefreshCw className={`size-4 ${retrying === `${i.kind}${i.id}` ? 'animate-spin' : ''}`} />
            </IconButton>
          )} />
        </Card>
        <Card title="Recently edited"><ItemList items={data.recentlyEdited} empty="Nothing edited yet." /></Card>
        <Card title={<span className="inline-flex items-center gap-2"><Inbox className="size-4 text-muted" /> Needs a place</span>}
          action={data.uncategorized.length ? <Link to="/hierarchy" className="text-xs font-semibold text-brand hover:underline">Assign</Link> : undefined}>
          <ItemList items={data.uncategorized} empty="Everything has a topic." />
        </Card>
      </div>
    </div>
  )
}
