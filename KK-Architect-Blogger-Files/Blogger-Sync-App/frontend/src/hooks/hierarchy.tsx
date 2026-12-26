import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { hierarchyApi, syncApi } from '../api'
import type { BloggerStatus, CategoryNode } from '../types'

export interface TopicOption { id: number; label: string; categoryId: number; subCategoryId: number; active: boolean }

interface HierarchyState {
  tree: CategoryNode[]
  topics: TopicOption[]
  status: BloggerStatus | undefined
  refresh: () => Promise<void>
  refreshStatus: () => Promise<void>
}

const Ctx = createContext<HierarchyState | null>(null)

/** Shares the taxonomy tree (sidebar, pickers) and Blogger status across the app. */
export function HierarchyProvider({ children }: { children: ReactNode }) {
  const [tree, setTree] = useState<CategoryNode[]>([])
  const [status, setStatus] = useState<BloggerStatus>()

  const refresh = useCallback(async () => {
    try { setTree(await hierarchyApi.tree(false)) } catch { /* sidebar shows empty tree */ }
  }, [])
  const refreshStatus = useCallback(async () => {
    try { setStatus(await syncApi.status()) } catch { setStatus(undefined) }
  }, [])

  useEffect(() => { void refresh(); void refreshStatus() }, [refresh, refreshStatus])

  const topics = useMemo<TopicOption[]>(() =>
    tree.flatMap(c => c.subCategories.flatMap(s => s.topics.map(t => ({
      id: t.id,
      label: `${c.name} › ${s.name} › ${t.name}`,
      categoryId: c.id,
      subCategoryId: s.id,
      active: c.isActive && s.isActive && t.isActive,
    })))), [tree])

  const value = useMemo(() => ({ tree, topics, status, refresh, refreshStatus }), [tree, topics, status, refresh, refreshStatus])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useHierarchy() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useHierarchy must be used inside HierarchyProvider')
  return v
}
