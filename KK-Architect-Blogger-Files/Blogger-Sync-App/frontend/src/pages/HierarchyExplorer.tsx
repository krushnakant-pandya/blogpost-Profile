import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { ChevronDown, ChevronRight, FileText, Folder, FolderInput, FolderOpen, GripVertical, Hash, Inbox, Newspaper } from 'lucide-react'
import { hierarchyApi, pagesApi, postsApi } from '../api'
import type { CategoryNode, TreeItem } from '../types'
import { useAsync } from '../hooks/useAsync'
import { useHierarchy } from '../hooks/hierarchy'
import { useToast } from '../hooks/toast'
import { Button, Card, ErrorBox, PageHeader, Spinner } from '../components/common/ui'
import { StatusBadge, SyncIndicator } from '../components/common/badges'
import { MoveDialog } from '../components/common/MoveDialog'

type Kind = 'cat' | 'sub' | 'topic' | 'page' | 'post'
interface NodeRef { kind: Kind; id: number; parentId?: number; label: string }

/** Which node kinds each dragged kind can be dropped on. */
const accepts: Record<Kind, Kind[]> = { cat: [], sub: ['cat', 'sub'], topic: ['sub', 'topic'], page: ['topic', 'page'], post: ['topic', 'post'] }
const UNCATEGORIZED = 'Uncategorized'

function Row({ node, depth, dragging, children, open, onToggle, icon, extra }:
  { node: NodeRef; depth: number; dragging: NodeRef | null; children: ReactNode; open?: boolean; onToggle?: () => void; icon: ReactNode; extra?: ReactNode }) {
  const key = `${node.kind}:${node.id}`
  const draggable = node.kind !== 'cat' && node.label !== UNCATEGORIZED
  const drag = useDraggable({ id: key, data: node, disabled: !draggable })
  const valid = !!dragging && accepts[dragging.kind].includes(node.kind) && `${dragging.kind}:${dragging.id}` !== key
  const drop = useDroppable({ id: key, data: node, disabled: !valid })

  return (
    <div ref={drop.setNodeRef}
      className={`group flex items-center gap-1.5 rounded-md py-1 pr-2 transition-colors ${drag.isDragging ? 'opacity-40' : ''} ${
        drop.isOver ? 'bg-brand-soft ring-2 ring-brand' : valid ? 'bg-[#f4f9ff]' : 'hover:bg-[#fafafa]'}`}
      style={{ paddingLeft: depth * 22 + 6 }}>
      {draggable
        ? <button ref={drag.setNodeRef} {...drag.listeners} {...drag.attributes} aria-label={`Drag ${node.label}`}
            className="cursor-grab rounded p-0.5 text-gray-400 opacity-60 group-hover:opacity-100 hover:text-ink active:cursor-grabbing">
            <GripVertical className="size-4" />
          </button>
        : <span className="w-5" />}
      {onToggle
        ? <button onClick={onToggle} className="rounded p-0.5 text-muted hover:text-ink" aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} ${node.label}`}>
            {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
          </button>
        : <span className="w-5" />}
      <span className="text-muted">{icon}</span>
      <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
      {extra}
    </div>
  )
}

export function HierarchyExplorer() {
  const toast = useToast()
  const { refresh, refreshStatus } = useHierarchy()
  const { data: tree, error, loading, reload } = useAsync(() => hierarchyApi.tree(true), [])
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const [dragging, setDragging] = useState<NodeRef | null>(null)
  const [assign, setAssign] = useState<{ kind: 'page' | 'post'; ids: number[] } | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor))
  const toggle = (k: string) => setClosed(c => ({ ...c, [k]: !c[k] }))

  const uncategorized = useMemo(() => {
    const t = tree?.find(c => c.name === UNCATEGORIZED)?.subCategories[0]?.topics[0]
    return t?.items ?? []
  }, [tree])

  const after = (resync: number, what: string) => {
    toast(`${what}${resync ? ` ${resync} synced item${resync === 1 ? '' : 's'} now need a push to Blogger.` : ''}`)
    void reload(); void refresh(); void refreshStatus()
  }

  const findTopicItems = (t: CategoryNode[], topicId: number, kind: 'page' | 'post') =>
    t.flatMap(c => c.subCategories.flatMap(s => s.topics)).find(x => x.id === topicId)?.items?.filter(i => i.kind === kind) ?? []

  const onDragEnd = async (e: DragEndEvent) => {
    setDragging(null)
    const from = e.active.data.current as NodeRef | undefined
    const to = e.over?.data.current as NodeRef | undefined
    if (!from || !to || !tree || !accepts[from.kind].includes(to.kind)) return
    try {
      if (from.kind === 'sub' || from.kind === 'topic') {
        const parentId = to.kind === 'cat' || to.kind === 'sub' && from.kind === 'topic' ? to.id : to.parentId!
        let position: number | undefined
        if (to.kind === from.kind) {
          const siblings = from.kind === 'sub'
            ? tree.find(c => c.id === parentId)?.subCategories.filter(s => s.id !== from.id) ?? []
            : tree.flatMap(c => c.subCategories).find(s => s.id === parentId)?.topics.filter(t => t.id !== from.id) ?? []
          position = siblings.findIndex(s => s.id === to.id) + 1
        }
        const r = await hierarchyApi.move(from.kind === 'sub' ? 'subcategory' : 'topic', from.id, parentId, position)
        after(r.resyncNeeded, `Moved “${from.label}”.`)
      } else {
        const kind = from.kind as 'page' | 'post'
        const topicId = to.kind === 'topic' ? to.id : to.parentId!
        let resync = 0
        if (topicId !== from.parentId) resync = (await (kind === 'page' ? pagesApi : postsApi).move([from.id], topicId)).resyncNeeded
        if (kind === 'page' && to.kind === 'page') {
          const ids = findTopicItems(tree, topicId, 'page').map(i => i.id).filter(id => id !== from.id)
          ids.splice(ids.indexOf(to.id), 0, from.id)
          await pagesApi.reorder(ids)
        }
        after(resync, `Moved “${from.label}”.`)
      }
    } catch (err) {
      toast((err as Error).message, 'error')
    }
  }

  const leaf = (item: TreeItem, topicId: number, depth: number) => (
    <Row key={`${item.kind}${item.id}`} node={{ kind: item.kind, id: item.id, parentId: topicId, label: item.title }} depth={depth} dragging={dragging}
      icon={item.kind === 'page' ? <FileText className="size-4" /> : <Newspaper className="size-4" />}
      extra={<div className="flex shrink-0 items-center gap-3"><SyncIndicator compact state={item.syncState} /><StatusBadge status={item.status} /></div>}>
      <Link to={`/${item.kind}s/${item.id}`} className="truncate text-sm hover:text-brand">{item.title}</Link>
      <span className="shrink-0 rounded bg-[#f3f3f3] px-1.5 text-[10px] font-semibold text-muted uppercase">{item.kind}</span>
    </Row>
  )

  return (
    <div>
      <PageHeader title="Hierarchy" subtitle="Category › Sub-category › Topic › Pages and Posts. Drag to move or reorder; the app is the master of this structure."
        actions={<Button onClick={() => setClosed({})}>Expand all</Button>} />

      {uncategorized.length > 0 && (
        <Card className="mb-4" title={<span className="inline-flex items-center gap-2"><Inbox className="size-4 text-amber-600" /> Needs a place ({uncategorized.length})</span>}
          action={<span className="text-xs text-muted">Pulled from Blogger without matching labels</span>}>
          <ul className="divide-y divide-line">
            {uncategorized.map(i => (
              <li key={`${i.kind}${i.id}`} className="flex items-center gap-3 px-5 py-2 text-sm">
                {i.kind === 'page' ? <FileText className="size-4 text-muted" /> : <Newspaper className="size-4 text-muted" />}
                <Link to={`/${i.kind}s/${i.id}`} className="min-w-0 flex-1 truncate hover:text-brand">{i.title}</Link>
                <StatusBadge status={i.status} />
                <Button icon={<FolderInput className="size-4" />} onClick={() => setAssign({ kind: i.kind, ids: [i.id] })}>Assign topic</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        {error ? <div className="p-4"><ErrorBox error={error} onRetry={reload} /></div>
          : loading && !tree ? <Spinner />
          : (
            <DndContext sensors={sensors} onDragStart={(e: DragStartEvent) => setDragging(e.active.data.current as NodeRef)}
              onDragCancel={() => setDragging(null)} onDragEnd={e => void onDragEnd(e)}>
              <div className="p-3" role="tree" aria-label="Content hierarchy">
                {tree?.map(c => {
                  const ck = `cat:${c.id}`
                  return (
                    <div key={c.id} role="treeitem" aria-expanded={!closed[ck]}>
                      <Row node={{ kind: 'cat', id: c.id, label: c.name }} depth={0} dragging={dragging} open={!closed[ck]} onToggle={() => toggle(ck)}
                        icon={closed[ck] ? <Folder className="size-4 text-accent" /> : <FolderOpen className="size-4 text-accent" />}
                        extra={<Counts pages={c.counts.pages} posts={c.counts.posts} />}>
                        <span className={`font-bold ${c.isActive ? '' : 'opacity-50'}`}>{c.name}</span>
                      </Row>
                      {!closed[ck] && c.subCategories.map(s => {
                        const sk = `sub:${s.id}`
                        return (
                          <div key={s.id}>
                            <Row node={{ kind: 'sub', id: s.id, parentId: c.id, label: s.name }} depth={1} dragging={dragging} open={!closed[sk]} onToggle={() => toggle(sk)}
                              icon={<Folder className="size-4" />} extra={<Counts pages={s.counts.pages} posts={s.counts.posts} />}>
                              <span className={`font-semibold ${s.isActive ? '' : 'opacity-50'}`}>{s.name}</span>
                            </Row>
                            {!closed[sk] && s.topics.map(t => {
                              const tk = `topic:${t.id}`
                              const items = t.items ?? []
                              return (
                                <div key={t.id}>
                                  <Row node={{ kind: 'topic', id: t.id, parentId: s.id, label: t.name }} depth={2} dragging={dragging}
                                    open={!closed[tk]} onToggle={items.length ? () => toggle(tk) : undefined}
                                    icon={<Hash className="size-4" />} extra={<Counts pages={t.counts.pages} posts={t.counts.posts} />}>
                                    <span className={t.isActive ? '' : 'opacity-50'}>{t.name}</span>
                                  </Row>
                                  {!closed[tk] && items.map(i => leaf(i, t.id, 3))}
                                </div>
                              )
                            })}
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
              <DragOverlay>
                {dragging && <div className="rounded-md border border-brand bg-white px-3 py-1.5 text-sm font-semibold shadow-lg">{dragging.label}</div>}
              </DragOverlay>
            </DndContext>
          )}
      </Card>
      <p className="mt-3 text-xs text-muted">
        Drop a sub-category on a category, a topic on a sub-category, or a page/post on a topic. Dropping on an item of the same kind places it there.
        Keyboard: focus a handle, press Space, use arrow keys, Space to drop.
      </p>

      <MoveDialog open={!!assign} count={assign?.ids.length ?? 0} kind={assign?.kind ?? 'post'} onClose={() => setAssign(null)}
        onMove={async topicId => {
          const r = await (assign!.kind === 'page' ? pagesApi : postsApi).move(assign!.ids, topicId)
          after(r.resyncNeeded, 'Assigned.')
        }} />
    </div>
  )
}

function Counts({ pages, posts }: { pages: number; posts: number }) {
  return (
    <span className="flex shrink-0 gap-2 text-xs text-muted tabular-nums">
      <span title="Pages">{pages} pg</span><span title="Posts">{posts} posts</span>
    </span>
  )
}
