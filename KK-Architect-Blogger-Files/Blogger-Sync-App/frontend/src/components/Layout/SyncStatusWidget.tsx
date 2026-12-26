import { Link } from 'react-router'
import { Cloud, CloudOff, TriangleAlert } from 'lucide-react'
import { useHierarchy } from '../../hooks/hierarchy'
import { timeAgo } from '../../lib/format'

export function SyncStatusWidget() {
  const { status } = useHierarchy()
  const connected = !!status?.connected && !!status.blogIdVerified
  return (
    <Link to="/settings/blogger" className="block rounded-lg border border-line bg-white p-3 text-xs hover:border-brand/50">
      <div className="mb-1 flex items-center gap-2 font-semibold text-ink">
        {connected ? <Cloud className="size-4 text-green-700" aria-hidden /> : <CloudOff className="size-4 text-gray-500" aria-hidden />}
        {connected ? status!.blogName ?? 'Blogger connected' : status?.connected ? 'Check Blogger settings' : 'Blogger not connected'}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted">
        <span>Last sync: {timeAgo(status?.lastSyncAt)}</span>
        {!!status?.pendingCount && <span className="text-amber-700">{status.pendingCount} pending</span>}
        {!!status?.errorCount && (
          <span className="inline-flex items-center gap-1 text-red-700"><TriangleAlert className="size-3" aria-hidden />{status.errorCount} failed</span>
        )}
      </div>
    </Link>
  )
}
