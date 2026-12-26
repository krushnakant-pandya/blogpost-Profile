import { CircleAlert, CircleCheck, Clock, CloudDownload, ExternalLink, Globe, HardDrive } from 'lucide-react'
import type { CompareState, ContentStatus, SyncState } from '../../types'
import { formatDateTime, timeAgo } from '../../lib/format'

const statusStyle: Record<ContentStatus, string> = {
  Draft: 'bg-gray-100 text-gray-700 ring-gray-300',
  Submitted: 'bg-amber-50 text-amber-800 ring-amber-300',
  Published: 'bg-green-50 text-green-800 ring-green-300',
}
const statusLabel: Record<ContentStatus, string> = { Draft: 'Draft', Submitted: 'In review', Published: 'Published' }

export function StatusBadge({ status }: { status: ContentStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${statusStyle[status]}`}>
      {statusLabel[status]}
    </span>
  )
}

const syncMeta: Record<SyncState, { label: string; className: string; Icon: typeof CircleCheck }> = {
  Synced: { label: 'Synced', className: 'text-green-700', Icon: CircleCheck },
  Pending: { label: 'Local changes', className: 'text-amber-700', Icon: Clock },
  Error: { label: 'Push failed', className: 'text-red-700', Icon: CircleAlert },
  NotSynced: { label: 'Local only', className: 'text-gray-600', Icon: HardDrive },
}

const compareMeta: Record<CompareState, { label: string; className: string; Icon: typeof CircleCheck }> = {
  Synced: { label: 'Synced', className: 'bg-green-50 text-green-800 ring-green-300', Icon: CircleCheck },
  Local: { label: 'Local', className: 'bg-amber-50 text-amber-800 ring-amber-300', Icon: HardDrive },
  BlogOnly: { label: 'Blog only', className: 'bg-sky-50 text-sky-800 ring-sky-300', Icon: Globe },
  BlogChanged: { label: 'Changed on blog', className: 'bg-violet-50 text-violet-800 ring-violet-300', Icon: CloudDownload },
  Conflict: { label: 'Conflict', className: 'bg-red-50 text-red-800 ring-red-300', Icon: CircleAlert },
}
export const compareLabel = (s: CompareState) => compareMeta[s].label

/** Pill for the live comparison state; the icon and words carry the meaning, not only the colour. */
export function CompareBadge({ state }: { state: CompareState }) {
  const { label, className, Icon } = compareMeta[state]
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${className}`}>
      <Icon className="size-3.5" aria-hidden /> {label}
    </span>
  )
}

/** Icon + label for a sync state; full variant adds the time and the Blogger link. */
export function SyncIndicator({ state, lastSyncedAt, bloggerUrl, error, compact }:
  { state: SyncState; lastSyncedAt?: string | null; bloggerUrl?: string | null; error?: string | null; compact?: boolean }) {
  const { label, className, Icon } = syncMeta[state]
  const title = [label, lastSyncedAt ? `Last synced ${formatDateTime(lastSyncedAt)}` : null, error].filter(Boolean).join(' · ')
  if (compact) {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs ${className}`} title={title}>
        <Icon className="size-4" aria-hidden />
        <span>{state === 'Synced' ? timeAgo(lastSyncedAt) : label}</span>
      </span>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className={`inline-flex items-center gap-1.5 font-semibold ${className}`} title={title}>
        <Icon className="size-4" aria-hidden /> {label}
      </span>
      {lastSyncedAt && <span className="text-muted">Last synced {timeAgo(lastSyncedAt)}</span>}
      {bloggerUrl && (
        <a href={bloggerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
          View on Blogger <ExternalLink className="size-3.5" aria-hidden />
        </a>
      )}
      {error && <span className="w-full text-xs text-red-700">{error}</span>}
    </div>
  )
}
