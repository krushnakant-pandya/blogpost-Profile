import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { syncApi, taxonomyApi } from '../api'
import type { Category, SubCategory, Topic } from '../types'
import { useAsync } from '../hooks/useAsync'
import { useHierarchy } from '../hooks/hierarchy'
import { useToast } from '../hooks/toast'
import { Button, Card, EmptyState, ErrorBox, Field, IconButton, PageHeader, Spinner, inputClass } from '../components/common/ui'
import { ConfirmDialog, Modal } from '../components/common/Modal'

type Level = 'category' | 'subcategory' | 'topic'
type Item = Category | SubCategory | Topic

interface FormState { id?: number; level: Level; name: string; slug: string; description: string; isActive: boolean; parentId?: number }

const isProtected = (level: Level, item: Item) =>
  item.name === 'Uncategorized' && (level === 'category' ? true : level === 'subcategory' || level === 'topic')

export function TaxonomyManager() {
  const toast = useToast()
  const { refresh, refreshStatus } = useHierarchy()
  const [catId, setCatId] = useState<number>()
  const [subId, setSubId] = useState<number>()
  const cats = useAsync(() => taxonomyApi.categories(), [])
  const subs = useAsync(() => (catId ? taxonomyApi.subCategories(catId) : Promise.resolve([])), [catId])
  const topics = useAsync(() => (subId ? taxonomyApi.topics(subId) : Promise.resolve([])), [subId])
  const [form, setForm] = useState<FormState | null>(null)
  const [saving, setSaving] = useState(false)
  const [del, setDel] = useState<{ level: Level; item: Item } | null>(null)
  const [resync, setResync] = useState(0)
  const [pushing, setPushing] = useState(false)

  useEffect(() => { if (!catId && cats.data?.length) setCatId(cats.data[0].id) }, [cats.data, catId])
  useEffect(() => { setSubId(subs.data?.[0]?.id) }, [subs.data])

  const reloadAll = () => { void cats.reload(); void subs.reload(); void topics.reload(); void refresh() }

  const open = (level: Level, item?: Item) => setForm({
    id: item?.id, level, name: item?.name ?? '', slug: item?.slug ?? '', description: item?.description ?? '', isActive: item?.isActive ?? true,
    parentId: level === 'subcategory' ? (item as SubCategory | undefined)?.categoryId ?? catId
      : level === 'topic' ? (item as Topic | undefined)?.subCategoryId ?? subId : undefined,
  })

  const save = async () => {
    if (!form || !form.name.trim()) return
    setSaving(true)
    const base = { name: form.name.trim(), slug: form.slug.trim() || null, description: form.description.trim() || null, isActive: form.isActive }
    try {
      let affected = 0
      if (form.level === 'category') {
        if (form.id) affected = (await taxonomyApi.updateCategory(form.id, base)).resyncNeeded
        else setCatId((await taxonomyApi.createCategory(base)).id)
      } else if (form.level === 'subcategory') {
        const d = { ...base, categoryId: form.parentId! }
        if (form.id) affected = (await taxonomyApi.updateSubCategory(form.id, d)).resyncNeeded
        else await taxonomyApi.createSubCategory(d)
      } else {
        const d = { ...base, subCategoryId: form.parentId! }
        if (form.id) affected = (await taxonomyApi.updateTopic(form.id, d)).resyncNeeded
        else await taxonomyApi.createTopic(d)
      }
      toast(form.id ? 'Saved.' : 'Added.')
      if (affected) setResync(r => r + affected)
      setForm(null)
      reloadAll(); void refreshStatus()
    } catch (e) { toast((e as Error).message, 'error') } finally { setSaving(false) }
  }

  const remove = async () => {
    if (!del) return
    try {
      if (del.level === 'category') { await taxonomyApi.deleteCategory(del.item.id); setCatId(undefined) }
      else if (del.level === 'subcategory') await taxonomyApi.deleteSubCategory(del.item.id)
      else await taxonomyApi.deleteTopic(del.item.id)
      toast('Deleted.')
      reloadAll()
    } catch (e) { toast((e as Error).message, 'error') } finally { setDel(null) }
  }

  const reorder = async (level: Level, list: Item[], index: number, dir: -1 | 1) => {
    const ids = list.map(i => i.id)
    ;[ids[index], ids[index + dir]] = [ids[index + dir], ids[index]]
    try {
      await (level === 'category' ? taxonomyApi.reorderCategories(ids) : level === 'subcategory' ? taxonomyApi.reorderSubCategories(ids) : taxonomyApi.reorderTopics(ids))
      reloadAll()
    } catch (e) { toast((e as Error).message, 'error') }
  }

  const pushAffected = async () => {
    setPushing(true)
    try {
      const r = await syncApi.pushAll()
      toast(`Pushed ${r.pushed}${r.failed ? `, ${r.failed} failed` : ''}.`, r.failed ? 'error' : 'success')
      setResync(0); void refreshStatus()
    } catch (e) { toast((e as Error).message, 'error') } finally { setPushing(false) }
  }

  const column = (level: Level, title: string, state: { data?: Item[]; error?: Error; loading: boolean; reload: () => void },
    selectedId: number | undefined, onSelect: ((id: number) => void) | undefined, canAdd: boolean, count: (i: Item) => string) => (
    <Card title={title} className="flex min-h-[420px] flex-col"
      action={<Button variant="ghost" icon={<Plus className="size-4" />} disabled={!canAdd} onClick={() => open(level)}>Add</Button>}>
      {state.error ? <div className="p-3"><ErrorBox error={state.error} onRetry={state.reload} /></div>
        : state.loading && !state.data ? <Spinner />
        : !state.data?.length ? <EmptyState title={canAdd ? 'Nothing here yet' : 'Select a parent first'} />
        : (
          <ul className="divide-y divide-line">
            {state.data.map((item, i, list) => (
              <li key={item.id} className={`group flex items-center gap-1 pr-2 ${selectedId === item.id ? 'bg-accent-soft' : 'hover:bg-[#fafafa]'}`}>
                <button className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left" onClick={() => onSelect?.(item.id)} disabled={!onSelect}>
                  <span className={`truncate font-semibold ${selectedId === item.id ? 'text-accent' : ''} ${item.isActive ? '' : 'opacity-50'}`}>{item.name}</span>
                  {!item.isActive && <span className="rounded bg-gray-100 px-1.5 text-[10px] font-semibold text-muted uppercase">Hidden</span>}
                  <span className="ml-auto shrink-0 text-xs text-muted">{count(item)}</span>
                  {onSelect && <ChevronRight className="size-4 shrink-0 text-gray-400" aria-hidden />}
                </button>
                <IconButton label="Move up" disabled={i === 0} onClick={() => void reorder(level, list, i, -1)}><ArrowUp className="size-3.5" /></IconButton>
                <IconButton label="Move down" disabled={i === list.length - 1} onClick={() => void reorder(level, list, i, 1)}><ArrowDown className="size-3.5" /></IconButton>
                <IconButton label={`Edit ${item.name}`} onClick={() => open(level, item)}><Pencil className="size-3.5" /></IconButton>
                <IconButton label={`Delete ${item.name}`} disabled={isProtected(level, item)} onClick={() => setDel({ level, item })}><Trash2 className="size-3.5" /></IconButton>
              </li>
            ))}
          </ul>
        )}
    </Card>
  )

  return (
    <div>
      <PageHeader title="Taxonomy" subtitle="Categories, sub-categories and topics. Names become Blogger labels, so renaming marks synced posts for a re-push." />

      {resync > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>{resync} synced item{resync === 1 ? '' : 's'} now need a push so Blogger labels match the new names.</span>
          <Button variant="primary" busy={pushing} onClick={pushAffected}>Push affected now</Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {column('category', 'Categories', cats, catId, setCatId, true, i => `${(i as Category).subCategoryCount} sub`)}
        {column('subcategory', 'Sub-categories', subs, subId, setSubId, !!catId, i => `${(i as SubCategory).topicCount} topics`)}
        {column('topic', 'Topics', topics, undefined, undefined, !!subId, i => `${(i as Topic).pageCount + (i as Topic).postCount} items`)}
      </div>

      <Modal open={!!form} onClose={() => setForm(null)}
        title={`${form?.id ? 'Edit' : 'Add'} ${form?.level === 'subcategory' ? 'sub-category' : form?.level ?? ''}`}
        footer={<>
          <Button onClick={() => setForm(null)}>Cancel</Button>
          <Button variant="primary" busy={saving} disabled={!form?.name.trim()} onClick={save}>Save</Button>
        </>}>
        {form && (
          <form className="space-y-4 p-5" onSubmit={e => { e.preventDefault(); void save() }}>
            {form.level === 'subcategory' && (
              <Field label="Category" htmlFor="tx-parent">
                <select id="tx-parent" className={inputClass} value={form.parentId} onChange={e => setForm({ ...form, parentId: Number(e.target.value) })}>
                  {cats.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
            )}
            {form.level === 'topic' && <TopicParentPicker value={form.parentId} onChange={v => setForm({ ...form, parentId: v })} />}
            <Field label="Name" htmlFor="tx-name" hint={form.level === 'category' ? 'Used as the Blogger label. Match the theme’s topic links (e.g. Architecture, Cloud, AI).' : '“General” is not sent as a label.'}>
              <input id="tx-name" autoFocus maxLength={100} className={inputClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Slug" htmlFor="tx-slug" hint="Leave empty to generate from the name.">
              <input id="tx-slug" maxLength={120} className={inputClass} value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} />
            </Field>
            <Field label="Description" htmlFor="tx-desc">
              <textarea id="tx-desc" rows={3} maxLength={1000} className={`${inputClass} h-auto py-2`} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} />
              Active (shown in pickers and the sidebar)
            </label>
          </form>
        )}
      </Modal>

      <ConfirmDialog open={!!del} danger title={`Delete “${del?.item.name}”?`} confirmLabel="Delete" onClose={() => setDel(null)} onConfirm={remove}
        message={<p>Only empty items can be deleted. Move their children or content elsewhere first.</p>} />
    </div>
  )
}

/** Sub-category picker grouped by category (moving a topic to another sub-category). */
function TopicParentPicker({ value, onChange }: { value?: number; onChange: (v: number) => void }) {
  const { tree } = useHierarchy()
  return (
    <Field label="Sub-category" htmlFor="tx-sub">
      <select id="tx-sub" className={inputClass} value={value} onChange={e => onChange(Number(e.target.value))}>
        {tree.map(c => (
          <optgroup key={c.id} label={c.name}>
            {c.subCategories.map(s => <option key={s.id} value={s.id}>{c.name} › {s.name}</option>)}
          </optgroup>
        ))}
      </select>
    </Field>
  )
}
