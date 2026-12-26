import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CircleAlert, CircleCheck, CloudDownload, CloudUpload, ExternalLink, Link2, Unlink } from 'lucide-react'
import { syncApi } from '../api'
import type { SyncSummary } from '../types'
import { useAsync } from '../hooks/useAsync'
import { useHierarchy } from '../hooks/hierarchy'
import { useToast } from '../hooks/toast'
import { formatDateTime } from '../lib/format'
import { Button, Card, ErrorBox, PageHeader, Spinner } from '../components/common/ui'
import { ConfirmDialog } from '../components/common/Modal'

function Check({ ok, label, detail }: { ok: boolean; label: string; detail?: string | null }) {
  return (
    <li className="flex items-start gap-2.5">
      {ok ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-green-700" aria-hidden /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-gray-400" aria-hidden />}
      <div><p className="font-semibold">{label}</p>{detail && <p className="text-xs text-muted">{detail}</p>}</div>
    </li>
  )
}

const resultStyle: Record<string, string> = {
  Success: 'text-green-700', Failed: 'text-red-700', Skipped: 'text-gray-500', Conflict: 'text-amber-700',
}

export function BloggerSettings() {
  const toast = useToast()
  const { refresh, refreshStatus } = useHierarchy()
  const [params, setParams] = useSearchParams()
  const status = useAsync(() => syncApi.status(), [])
  const log = useAsync(() => syncApi.log(40), [])
  const [busy, setBusy] = useState<'connect' | 'disconnect' | 'pull' | 'push' | null>(null)
  const [summary, setSummary] = useState<{ kind: 'pull' | 'push'; s: SyncSummary } | null>(null)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)

  useEffect(() => {
    if (params.get('connected')) { toast('Google account connected.'); setParams({}, { replace: true }); void refreshStatus() }
    else if (params.get('error')) { toast(`Google sign-in failed: ${params.get('error')}`, 'error'); setParams({}, { replace: true }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const s = status.data
  const reloadAll = () => { void status.reload(); void log.reload(); void refreshStatus(); void refresh() }

  const connect = async () => {
    setBusy('connect')
    try { window.location.href = (await syncApi.connectUrl()).url }
    catch (e) { toast((e as Error).message, 'error'); setBusy(null) }
  }
  const disconnect = async () => {
    setBusy('disconnect'); setConfirmDisconnect(false)
    try { await syncApi.disconnect(); toast('Disconnected from Google.'); reloadAll() }
    catch (e) { toast((e as Error).message, 'error') } finally { setBusy(null) }
  }
  const runSync = async (kind: 'pull' | 'push') => {
    setBusy(kind)
    try {
      const r = kind === 'pull' ? await syncApi.pullAll() : await syncApi.pushAll()
      setSummary({ kind, s: r })
      toast(kind === 'pull' ? `Pull finished: ${r.created} new, ${r.updated} updated.` : `Push finished: ${r.pushed} pushed.`,
        r.failed || r.conflicts ? 'error' : 'success')
      reloadAll()
    } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(null) }
  }

  const ready = !!s?.connected && !!s.blogIdVerified

  return (
    <div>
      <PageHeader title="Blogger settings" subtitle="Connect your Google account, check the blog, and run a full sync." />
      {status.error && <div className="mb-4"><ErrorBox error={status.error} onRetry={status.reload} /></div>}
      {!s && !status.error ? <Spinner /> : s && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card title="Connection">
            <div className="space-y-5 p-5 text-sm">
              <ul className="space-y-3">
                <Check ok={s.configured} label="Google OAuth client configured"
                  detail={s.configured ? null : 'Set Blogger:ClientId and Blogger:ClientSecret with dotnet user-secrets (see README).'} />
                <Check ok={!!s.blogId} label="Blog id set" detail={s.blogId ? `Blogger:BlogId = ${s.blogId}` : 'Set Blogger:BlogId in appsettings.json.'} />
                <Check ok={s.connected} label="Google account connected" detail={s.connected ? null : 'Sign in with the Google account that owns the blog.'} />
                <Check ok={s.blogIdVerified} label="Blog verified"
                  detail={s.blogIdVerified ? s.blogName : s.connected ? s.error ?? 'Could not read the blog.' : null} />
              </ul>
              {s.blogUrl && (
                <a href={s.blogUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
                  {s.blogUrl} <ExternalLink className="size-3.5" aria-hidden />
                </a>
              )}
              {s.error && !s.connected && <p className="rounded-md bg-[#f7f7f7] px-3 py-2 text-xs text-muted">{s.error}</p>}
              <div className="flex flex-wrap gap-2">
                {!s.connected
                  ? <Button variant="primary" icon={<Link2 className="size-4" />} disabled={!s.configured} busy={busy === 'connect'} onClick={connect}>Connect Google account</Button>
                  : <Button icon={<Unlink className="size-4" />} busy={busy === 'disconnect'} onClick={() => setConfirmDisconnect(true)}>Disconnect</Button>}
              </div>
            </div>
          </Card>

          <Card title="Sync">
            <div className="space-y-4 p-5 text-sm">
              <dl className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg bg-[#f7f7f7] p-3"><dt className="text-xs text-muted">Last sync</dt><dd className="mt-1 font-semibold">{formatDateTime(s.lastSyncAt)}</dd></div>
                <div className="rounded-lg bg-amber-50 p-3"><dt className="text-xs text-amber-800">Pending</dt><dd className="mt-1 text-xl font-bold text-amber-900 tabular-nums">{s.pendingCount}</dd></div>
                <div className="rounded-lg bg-red-50 p-3"><dt className="text-xs text-red-800">Failed</dt><dd className="mt-1 text-xl font-bold text-red-900 tabular-nums">{s.errorCount}</dd></div>
              </dl>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-line p-4">
                  <p className="font-semibold">Pull from Blogger</p>
                  <p className="mt-1 mb-3 text-xs text-muted">Imports posts and pages. Known items keep their place in your hierarchy; new ones are placed by labels or go to Uncategorized.</p>
                  <Button icon={<CloudDownload className="size-4" />} disabled={!ready || busy !== null} busy={busy === 'pull'} onClick={() => runSync('pull')}>Pull all</Button>
                </div>
                <div className="rounded-lg border border-line p-4">
                  <p className="font-semibold">Push to Blogger</p>
                  <p className="mt-1 mb-3 text-xs text-muted">Sends every published item that is pending or failed, with current labels.</p>
                  <Button variant="accent" icon={<CloudUpload className="size-4" />} disabled={!ready || busy !== null} busy={busy === 'push'} onClick={() => runSync('push')}>Push all</Button>
                </div>
              </div>
              {summary && (
                <div className="rounded-lg border border-line bg-[#fafafa] p-4">
                  <p className="mb-2 font-semibold">{summary.kind === 'pull' ? 'Pull' : 'Push'} result</p>
                  <p className="text-xs text-muted">
                    {summary.kind === 'pull'
                      ? `${summary.s.created} created · ${summary.s.updated} updated · ${summary.s.unchanged} unchanged · ${summary.s.conflicts} conflicts · ${summary.s.failed} failed`
                      : `${summary.s.pushed} pushed · ${summary.s.unchanged} already up to date · ${summary.s.failed} failed`}
                  </p>
                  {summary.s.messages.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">{summary.s.messages.map((m, i) => <li key={i}>{m}</li>)}</ul>
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      <Card title="Recent sync activity" className="mt-4">
        {log.error ? <div className="p-4"><ErrorBox error={log.error} onRetry={log.reload} /></div>
          : !log.data ? <Spinner />
          : log.data.length === 0 ? <p className="p-5 text-sm text-muted">No sync activity yet.</p>
          : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-[#fafafa] text-left text-xs font-semibold tracking-wide text-muted uppercase">
                  <tr><th className="px-5 py-2">When</th><th className="px-2 py-2">Action</th><th className="px-2 py-2">Item</th><th className="px-2 py-2">Result</th><th className="px-5 py-2">Details</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {log.data.map(l => (
                    <tr key={l.id}>
                      <td className="px-5 py-2 text-xs whitespace-nowrap text-muted">{formatDateTime(l.startedAt)}</td>
                      <td className="px-2 py-2">{l.direction}</td>
                      <td className="px-2 py-2">{l.entityType}{l.entityId ? ` #${l.entityId}` : ''}</td>
                      <td className={`px-2 py-2 font-semibold ${resultStyle[l.result]}`}>{l.result}</td>
                      <td className="max-w-[420px] truncate px-5 py-2 text-xs text-muted" title={l.message ?? ''}>{l.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Card>

      <ConfirmDialog open={confirmDisconnect} title="Disconnect Google?" confirmLabel="Disconnect" onClose={() => setConfirmDisconnect(false)} onConfirm={disconnect}
        message={<p>The stored token is revoked and deleted. Content stays as it is, here and on Blogger. Publishing will not sync until you connect again.</p>} />
    </div>
  )
}
