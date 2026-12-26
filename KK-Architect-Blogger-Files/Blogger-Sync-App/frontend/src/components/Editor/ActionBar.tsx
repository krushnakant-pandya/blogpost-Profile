import { ArrowLeft, CloudDownload, Eye, RefreshCw, Send, Undo2, UploadCloud } from 'lucide-react'
import { Link } from 'react-router'
import type { ContentStatus, WorkflowActionName } from '../../types'
import { StatusBadge } from '../common/badges'
import { Button } from '../common/ui'

export type EditorAction = WorkflowActionName | 'sync' | 'pull'

/** Blogger-style top bar: Save as draft, Submit for review, Preview, Publish/Update, Revert to draft. */
export function ActionBar({ kind, isNew, status, allowed, busy, dirty, title, onBlogger, onAction, onPreview }:
  { kind: 'post' | 'page'; isNew: boolean; status: ContentStatus; allowed: WorkflowActionName[]; onBlogger: boolean
    busy: EditorAction | null; dirty: boolean; title: string
    onAction: (a: EditorAction) => void; onPreview: () => void }) {
  const can = (a: WorkflowActionName) => isNew ? ['save-draft', 'submit', 'publish'].includes(a) : allowed.includes(a)
  const disabled = busy !== null

  return (
    <div className="sticky top-0 z-20 -mx-4 -mt-6 mb-5 flex flex-wrap items-center gap-2 border-b border-line bg-white/95 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <Link to={kind === 'post' ? '/posts' : '/pages'} className="rounded-md p-1.5 text-muted hover:bg-black/5 hover:text-ink"
        aria-label={`Back to ${kind}s`}>
        <ArrowLeft className="size-5" />
      </Link>
      <div className="mr-auto flex min-w-0 items-center gap-2">
        <span className="truncate text-sm font-semibold text-ink">{title || (isNew ? `New ${kind}` : 'Untitled')}</span>
        <StatusBadge status={isNew ? 'Draft' : status} />
        {dirty && <span className="text-xs text-muted">Unsaved changes</span>}
      </div>

      {can('revert-to-draft') && (
        <Button variant="ghost" icon={<Undo2 className="size-4" />} busy={busy === 'revert-to-draft'} disabled={disabled}
          onClick={() => onAction('revert-to-draft')}>Revert to draft</Button>
      )}
      {can('save-draft') && (
        <Button busy={busy === 'save-draft'} disabled={disabled} onClick={() => onAction('save-draft')} title="Ctrl+S">
          {status === 'Submitted' && !isNew ? 'Back to draft' : 'Save as draft'}
        </Button>
      )}
      {can('submit') && (
        <Button icon={<Send className="size-4" />} busy={busy === 'submit'} disabled={disabled} onClick={() => onAction('submit')}>
          Submit for review
        </Button>
      )}
      <Button icon={<Eye className="size-4" />} disabled={disabled} onClick={onPreview}>Preview</Button>
      {!isNew && onBlogger && (
        <Button variant="ghost" icon={<CloudDownload className="size-4" />} busy={busy === 'pull'} disabled={disabled}
          title="Replace the copy here with the version on Blogger" onClick={() => onAction('pull')}>
          Pull
        </Button>
      )}
      {!isNew && (
        <Button icon={<RefreshCw className="size-4" />} busy={busy === 'sync'} disabled={disabled || dirty}
          title={dirty ? 'Save first' : status === 'Published' ? 'Send this item to Blogger now' : 'Send this item to Blogger as a draft'}
          onClick={() => onAction('sync')}>
          Push
        </Button>
      )}
      {can('publish') && (
        <Button variant="accent" icon={<UploadCloud className="size-4" />} busy={busy === 'publish'} disabled={disabled}
          onClick={() => onAction('publish')}>Publish</Button>
      )}
      {can('update') && (
        <Button variant="accent" icon={<UploadCloud className="size-4" />} busy={busy === 'update'} disabled={disabled}
          onClick={() => onAction('update')}>Update</Button>
      )}
    </div>
  )
}
