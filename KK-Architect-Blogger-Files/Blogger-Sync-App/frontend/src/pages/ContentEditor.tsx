import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useBlocker, useNavigate, useParams, useSearchParams } from 'react-router'
import { Trash2 } from 'lucide-react'
import { ApiError, pagesApi, postsApi, syncApi } from '../api'
import type { ContentStatus, PageDetail, PageUpsert, PostDetail, PostUpsert, SyncState, WorkflowActionName } from '../types'
import { BloggerEditor } from '../components/Editor/BloggerEditor'
import { ActionBar, type EditorAction } from '../components/Editor/ActionBar'
import { PreviewModal, type PreviewData } from '../components/Editor/PreviewModal'
import { ConfirmDialog } from '../components/common/Modal'
import { HierarchyPicker } from '../components/common/HierarchyPicker'
import { TagInput } from '../components/common/TagInput'
import { SyncIndicator } from '../components/common/badges'
import { Button, Card, ErrorBox, Field, Spinner, inputClass } from '../components/common/ui'
import { useHierarchy } from '../hooks/hierarchy'
import { useToast } from '../hooks/toast'
import { formatDateTime } from '../lib/format'

type Kind = 'post' | 'page'
type Detail = PostDetail | PageDetail

interface Form {
  topicId: number | ''
  title: string
  slug: string
  contentHtml: string
  excerpt: string       // post excerpt or page summary
  tags: string[]
  displayOrder: string
}

const emptyForm = (topicId: number | ''): Form =>
  ({ topicId, title: '', slug: '', contentHtml: '', excerpt: '', tags: [], displayOrder: '' })

function toForm(kind: Kind, d: Detail): Form {
  return {
    topicId: d.topicId, title: d.title, slug: d.slug, contentHtml: d.contentHtml,
    excerpt: (kind === 'post' ? (d as PostDetail).excerpt : (d as PageDetail).summary) ?? '',
    tags: kind === 'post' ? (d as PostDetail).tags : [],
    displayOrder: kind === 'page' ? String((d as PageDetail).displayOrder) : '',
  }
}

const confirmText: Partial<Record<EditorAction, { title: string; body: string; label: string }>> = {
  publish: { title: 'Publish now?', label: 'Publish',
    body: 'The item goes live on your Blogger site straight away. Its Category, SubCategory, Topic and tags become Blogger labels.' },
  'revert-to-draft': { title: 'Revert to draft?', label: 'Revert to draft',
    body: 'The item is taken off your Blogger site and kept as a draft, here and on Blogger.' },
  pull: { title: 'Pull from Blogger?', label: 'Pull',
    body: 'The title and content here are replaced with the version on Blogger, including any unsaved changes. Its place in the hierarchy stays the same.' },
}

/** Create/edit screen shared by Posts and Pages. */
export function ContentEditor({ kind }: { kind: Kind }) {
  const { id } = useParams()
  const isNew = !id
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { topics, refresh, refreshStatus } = useHierarchy()

  const [detail, setDetail] = useState<Detail>()
  const [form, setForm] = useState<Form>(() => emptyForm(params.get('topicId') ? Number(params.get('topicId')) : ''))
  const [saved, setSaved] = useState<Form>(form)
  const [loadError, setLoadError] = useState<Error>()
  const [busy, setBusy] = useState<EditorAction | null>(null)
  const [confirm, setConfirm] = useState<EditorAction | null>(null)
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteRemote, setDeleteRemote] = useState(false)
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([])
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})

  const apiFor = kind === 'post' ? postsApi : pagesApi

  useEffect(() => {
    if (kind === 'post') postsApi.tags().then(setTagSuggestions).catch(() => {})
  }, [kind])

  useEffect(() => {
    if (isNew) { const f = emptyForm(form.topicId); setDetail(undefined); setForm(f); setSaved(f); return }
    let cancelled = false
    setLoadError(undefined)
    ;(kind === 'post' ? postsApi.get(Number(id)) : pagesApi.get(Number(id)))
      .then(d => { if (!cancelled) { const f = toForm(kind, d); setDetail(d); setForm(f); setSaved(f) } })
      .catch(e => !cancelled && setLoadError(e))
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, kind])

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved])

  // Warn before leaving with unsaved changes (in-app navigation and tab close).
  const leaving = useRef(false)
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    !leaving.current && dirty && busy === null && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setForm(f => ({ ...f, [k]: v })); setErrors(e => ({ ...e, [k]: undefined })) }

  const validate = () => {
    const e: typeof errors = {}
    if (!form.title.trim()) e.title = 'Add a title.'
    if (form.topicId === '') e.topicId = 'Choose where this belongs.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const payload = (): PostUpsert | PageUpsert => kind === 'post'
    ? { topicId: Number(form.topicId), title: form.title, slug: form.slug || null, contentHtml: form.contentHtml, excerpt: form.excerpt || null, tags: form.tags }
    : { topicId: Number(form.topicId), title: form.title, slug: form.slug || null, contentHtml: form.contentHtml, summary: form.excerpt || null,
        displayOrder: form.displayOrder === '' ? null : Number(form.displayOrder) }

  const syncMessage = (status: ContentStatus, state: SyncState, error: string | null, verb: string) => {
    if (status !== 'Published') return toast(`${verb}.`)
    if (state === 'Synced') toast(`${verb} and synced to Blogger.`)
    else if (state === 'Error') toast(`${verb} here, but Blogger sync failed: ${error ?? 'unknown error'}`, 'error')
    else toast(`${verb} here. Connect Blogger in Settings to push it to your site.`, 'info')
  }

  const run = useCallback(async (action: EditorAction) => {
    if (action !== 'revert-to-draft' && action !== 'sync' && action !== 'pull' && !validate()) return
    setBusy(action)
    try {
      let d: Detail
      if (isNew) {
        const created = await (kind === 'post' ? postsApi.create(payload() as PostUpsert) : pagesApi.create(payload() as PageUpsert))
        d = action === 'save-draft' ? created : await apiFor.transition(created.id, action as Exclude<WorkflowActionName, 'update'>)
      } else if (action === 'update') {
        d = await (kind === 'post' ? postsApi.update(Number(id), payload() as PostUpsert) : pagesApi.update(Number(id), payload() as PageUpsert))
      } else if (action === 'sync') {
        d = await apiFor.sync(Number(id))
      } else if (action === 'pull') {
        await syncApi.pull(kind, (kind === 'post' ? (detail as PostDetail).bloggerPostId : (detail as PageDetail).bloggerPageId)!)
        d = await apiFor.get(Number(id))
      } else {
        d = await (kind === 'post'
          ? postsApi.transition(Number(id), action, payload() as PostUpsert)
          : pagesApi.transition(Number(id), action, payload() as PageUpsert))
      }
      const f = action === 'revert-to-draft' ? { ...form } : toForm(kind, d)
      setDetail(d); setForm(f); setSaved(action === 'revert-to-draft' ? saved : f)
      const verb = { 'save-draft': 'Saved as draft', submit: 'Submitted for review', publish: 'Published', update: 'Updated',
        'revert-to-draft': 'Reverted to draft', sync: 'Pushed', pull: 'Pulled' }[action]
      if (action === 'pull') toast('Pulled from Blogger.')
      else if (action === 'sync') toast(d.syncState === 'Synced' ? 'Pushed to Blogger.' : d.syncState === 'Error'
        ? `Push failed: ${d.syncError}` : 'Not pushed: Blogger is not connected.', d.syncState === 'Synced' ? 'success' : d.syncState === 'Error' ? 'error' : 'info')
      else if (action === 'revert-to-draft' && d.syncState === 'Error') toast(`Reverted here, but Blogger failed: ${d.syncError}`, 'error')
      else syncMessage(d.status, d.syncState, d.syncError, verb)
      if (isNew) navigate(`/${kind}s/${d.id}`, { replace: true })
      void refresh(); void refreshStatus()
    } catch (e) {
      toast(e instanceof ApiError ? e.message : String(e), 'error')
    } finally {
      setBusy(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, saved, isNew, id, kind])

  const onAction = (a: EditorAction) => (confirmText[a] ? setConfirm(a) : void run(a))

  // Ctrl+S saves (draft/submitted) — never publishes.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        const status = detail?.status ?? 'Draft'
        if (busy === null && status !== 'Published') void run('save-draft')
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [run, busy, detail])

  const topic = topics.find(t => t.id === form.topicId)
  const pathParts = topic ? topic.label.split(' › ') : []
  const labels = useMemo(() => {
    if (kind !== 'post' || !topic || topic.label.startsWith('Uncategorized')) return form.tags
    const [c, s, t] = pathParts
    const out: string[] = []
    for (const l of [c, s !== 'General' ? s : '', t !== 'General' ? t : '', ...form.tags])
      if (l && !out.some(x => x.toLowerCase() === l.toLowerCase())) out.push(l)
    return out
  }, [kind, topic, form.tags, pathParts])

  const openPreview = () => setPreview({
    kind, title: form.title, html: form.contentHtml, path: pathParts, labels: kind === 'post' ? labels : [],
    date: kind === 'post' ? (detail as PostDetail | undefined)?.publishedAt : null,
    summary: kind === 'page' ? form.excerpt : null,
  })

  const doDelete = async () => {
    try {
      await apiFor.remove(Number(id), deleteRemote)
      leaving.current = true
      toast(`${kind === 'post' ? 'Post' : 'Page'} deleted.`)
      void refresh()
      navigate(`/${kind}s`, { replace: true })
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error')
    }
  }

  if (loadError) return <ErrorBox error={loadError} />
  if (!isNew && !detail) return <Spinner />

  const status = detail?.status ?? 'Draft'
  const c = confirm ? confirmText[confirm] : undefined

  return (
    <div>
      <ActionBar kind={kind} isNew={isNew} status={status} allowed={detail?.allowedActions ?? []} busy={busy} dirty={dirty}
        title={form.title} onAction={onAction} onPreview={openPreview}
        onBlogger={!!(detail && (kind === 'post' ? (detail as PostDetail).bloggerPostId : (detail as PageDetail).bloggerPageId))} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <div>
            <label htmlFor="title" className="sr-only">Title</label>
            <input id="title" value={form.title} onChange={e => set('title', e.target.value)} placeholder="Title" maxLength={250}
              aria-invalid={!!errors.title}
              className={`w-full rounded-xl border bg-white px-5 py-3 text-2xl font-bold outline-none placeholder:font-normal placeholder:text-gray-400 focus:ring-2 focus:ring-brand/20 ${
                errors.title ? 'border-red-400' : 'border-line focus:border-brand'}`} />
            {errors.title && <p className="mt-1 text-sm text-red-700">{errors.title}</p>}
          </div>
          <BloggerEditor value={form.contentHtml} onChange={html => set('contentHtml', html)}
            placeholder={kind === 'post' ? 'Write your post…' : 'Write the page content…'} />
        </div>

        <aside className="space-y-4">
          <Card title={kind === 'post' ? 'Post settings' : 'Page settings'}>
            <div className="space-y-4 p-5">
              <Field label="Topic" htmlFor="topic" hint="Category › SubCategory › Topic. Managed here, not on Blogger.">
                <HierarchyPicker id="topic" value={form.topicId} onChange={v => set('topicId', v)} />
                {errors.topicId && <p className="text-sm text-red-700">{errors.topicId}</p>}
              </Field>
              {kind === 'post' && (
                <Field label="Tags" htmlFor="tags">
                  <TagInput id="tags" value={form.tags} onChange={v => set('tags', v)} suggestions={tagSuggestions} />
                </Field>
              )}
              {kind === 'post' && labels.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Blogger labels</p>
                  <div className="flex flex-wrap gap-1.5">
                    {labels.map(l => <span key={l} className="rounded bg-[#f3f3f3] px-2 py-0.5 text-xs">{l}</span>)}
                  </div>
                </div>
              )}
              <Field label={kind === 'post' ? 'Excerpt' : 'Summary'} htmlFor="excerpt"
                hint={kind === 'post' ? 'Shown in post lists. Leave empty to skip.' : 'Short description of the page.'}>
                <textarea id="excerpt" rows={3} maxLength={1000} value={form.excerpt} onChange={e => set('excerpt', e.target.value)}
                  className={`${inputClass} h-auto py-2`} />
              </Field>
              <Field label="Slug" htmlFor="slug" hint="Used locally to identify the item. Blogger sets its own URL from the title.">
                <input id="slug" className={inputClass} value={form.slug} onChange={e => set('slug', e.target.value)} placeholder="generated from title" />
              </Field>
              {kind === 'page' && (
                <Field label="Display order" htmlFor="order" hint="Position among the pages of the same topic.">
                  <input id="order" type="number" min={0} className={inputClass} value={form.displayOrder} onChange={e => set('displayOrder', e.target.value)} placeholder="last" />
                </Field>
              )}
            </div>
          </Card>

          {detail && (
            <Card title="Blogger">
              <div className="space-y-3 p-5 text-sm">
                <SyncIndicator state={detail.syncState} lastSyncedAt={detail.lastSyncedAt} bloggerUrl={detail.bloggerUrl} error={detail.syncError} />
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted">
                  <dt>Blogger id</dt><dd className="truncate font-mono">{(kind === 'post' ? (detail as PostDetail).bloggerPostId : (detail as PageDetail).bloggerPageId) ?? '—'}</dd>
                  {kind === 'post' && <><dt>Published</dt><dd>{formatDateTime((detail as PostDetail).publishedAt)}</dd></>}
                  <dt>Updated</dt><dd>{formatDateTime(detail.updatedAt)}</dd>
                  <dt>Created</dt><dd>{formatDateTime(detail.createdAt)}</dd>
                </dl>
              </div>
            </Card>
          )}

          {detail && (
            <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={() => { setDeleteRemote(false); setDeleteOpen(true) }} className="w-full">
              Delete {kind}
            </Button>
          )}
        </aside>
      </div>

      <PreviewModal data={preview} onClose={() => setPreview(null)} />

      <ConfirmDialog open={!!c} title={c?.title ?? ''} message={<p>{c?.body}</p>} confirmLabel={c?.label}
        onClose={() => setConfirm(null)} onConfirm={() => { const a = confirm!; setConfirm(null); void run(a) }} />

      <ConfirmDialog open={deleteOpen} danger title={`Delete this ${kind}?`} confirmLabel="Delete"
        onClose={() => setDeleteOpen(false)} onConfirm={() => { setDeleteOpen(false); void doDelete() }}
        message={<p>“{form.title || 'Untitled'}” will be removed from this app. This cannot be undone.</p>}>
        {(kind === 'post' ? (detail as PostDetail | undefined)?.bloggerPostId : (detail as PageDetail | undefined)?.bloggerPageId) && (
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={deleteRemote} onChange={e => setDeleteRemote(e.target.checked)} />
            <span>Also delete it from Blogger. If you leave this unticked, the Blogger copy stays and a later pull will import it again.</span>
          </label>
        )}
      </ConfirmDialog>

      <ConfirmDialog open={blocker.state === 'blocked'} title="Leave without saving?" confirmLabel="Leave" danger
        onClose={() => blocker.reset?.()} onConfirm={() => blocker.proceed?.()}
        message={<p>Your changes to this {kind} haven’t been saved.</p>} />
    </div>
  )
}
