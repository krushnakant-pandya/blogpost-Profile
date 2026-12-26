// Mirrors the backend DTOs (enums are serialized as strings).

export type ContentStatus = 'Draft' | 'Submitted' | 'Published'
export type SyncState = 'NotSynced' | 'Synced' | 'Pending' | 'Error'
/** Live comparison with Blogger: Local = only here or changed here; BlogOnly = on Blogger, not in the app. */
export type CompareState = 'Synced' | 'Local' | 'BlogOnly' | 'BlogChanged' | 'Conflict'
export type WorkflowActionName = 'save-draft' | 'submit' | 'publish' | 'update' | 'revert-to-draft'
export type ContentKind = 'page' | 'post'

// ---------- taxonomy ----------
export interface Category {
  id: number; name: string; slug: string; description: string | null
  displayOrder: number; isActive: boolean; createdAt: string; subCategoryCount: number
}
export interface SubCategory {
  id: number; categoryId: number; categoryName: string; name: string; slug: string; description: string | null
  displayOrder: number; isActive: boolean; createdAt: string; topicCount: number
}
export interface Topic {
  id: number; subCategoryId: number; subCategoryName: string; categoryId: number; categoryName: string
  name: string; slug: string; description: string | null; displayOrder: number; isActive: boolean
  createdAt: string; pageCount: number; postCount: number
}
export interface CategoryUpsert { name: string; slug?: string | null; description?: string | null; displayOrder?: number | null; isActive: boolean }
export interface SubCategoryUpsert extends CategoryUpsert { categoryId: number }
export interface TopicUpsert extends CategoryUpsert { subCategoryId: number }
export interface TaxonomyChangeResult<T> { item: T; resyncNeeded: number }

// ---------- hierarchy ----------
export interface NodeCounts { pages: number; posts: number; draft: number; submitted: number; published: number }
export interface TreeItem { id: number; kind: ContentKind; title: string; status: ContentStatus; syncState: SyncState; displayOrder: number }
export interface TopicNode { id: number; name: string; slug: string; isActive: boolean; displayOrder: number; counts: NodeCounts; items: TreeItem[] | null }
export interface SubCategoryNode { id: number; name: string; slug: string; isActive: boolean; displayOrder: number; counts: NodeCounts; topics: TopicNode[] }
export interface CategoryNode { id: number; name: string; slug: string; isActive: boolean; displayOrder: number; counts: NodeCounts; subCategories: SubCategoryNode[] }
export interface MoveResult { moved: number; resyncNeeded: number }

// ---------- content ----------
export interface HierarchyPath {
  categoryId: number; categoryName: string; subCategoryId: number; subCategoryName: string
  topicId: number; topicName: string; display: string
}
interface SyncFields { bloggerId?: string | null; bloggerUrl: string | null; lastSyncedAt: string | null; syncError: string | null; syncState: SyncState }

export interface PageListItem extends SyncFields {
  id: number; title: string; slug: string; summary: string | null; path: HierarchyPath
  status: ContentStatus; displayOrder: number; updatedAt: string
}
export interface PageDetail extends SyncFields {
  id: number; topicId: number; title: string; slug: string; contentHtml: string; summary: string | null
  displayOrder: number; status: ContentStatus; bloggerPageId: string | null
  createdAt: string; updatedAt: string; path: HierarchyPath; allowedActions: WorkflowActionName[]
}
export interface PostListItem extends SyncFields {
  id: number; title: string; slug: string; excerpt: string | null; tags: string[]; path: HierarchyPath
  status: ContentStatus; publishedAt: string | null; updatedAt: string
}
export interface PostDetail extends SyncFields {
  id: number; topicId: number; title: string; slug: string; contentHtml: string; excerpt: string | null
  tags: string[]; status: ContentStatus; publishedAt: string | null; bloggerPostId: string | null
  createdAt: string; updatedAt: string; path: HierarchyPath; labels: string[]; allowedActions: WorkflowActionName[]
}
export interface PageUpsert { topicId: number; title: string; slug?: string | null; contentHtml: string; summary?: string | null; displayOrder?: number | null }
export interface PostUpsert { topicId: number; title: string; slug?: string | null; contentHtml: string; excerpt?: string | null; tags: string[] }

export interface ContentFilter { status?: ContentStatus; categoryId?: number; subCategoryId?: number; topicId?: number; search?: string }
export interface PostFilter extends ContentFilter { tag?: string; page?: number; pageSize?: number }
export interface Paged<T> { items: T[]; page: number; pageSize: number; totalCount: number; totalPages: number }

// ---------- sync ----------
export interface BloggerStatus {
  configured: boolean; connected: boolean; blogId: string | null; blogIdVerified: boolean
  blogName: string | null; blogUrl: string | null; error: string | null; lastSyncAt: string | null
  pendingCount: number; errorCount: number
}
export interface SyncSummary { created: number; updated: number; pushed: number; unchanged: number; conflicts: number; failed: number; messages: string[] }
export interface SyncCompareItem {
  kind: ContentKind; localId: number | null; bloggerId: string | null; title: string; path: string | null
  localStatus: ContentStatus | null; blogIsDraft: boolean | null; localUpdatedAt: string | null; blogUpdatedAt: string | null
  lastSyncedAt: string | null; bloggerUrl: string | null; state: CompareState; detail: string
}
export interface SyncCompare {
  checkedAt: string
  counts: { synced: number; local: number; blogOnly: number; blogChanged: number; conflict: number }
  items: SyncCompareItem[]
}
export interface PullItemResult { kind: ContentKind; localId: number; result: 'Created' | 'Updated' }
export interface SyncLog {
  id: number; startedAt: string; direction: 'Push' | 'Pull' | 'Revert'; entityType: string; entityId: number | null
  result: 'Success' | 'Failed' | 'Skipped' | 'Conflict'; message: string | null
}

// ---------- dashboard ----------
export interface ItemRef { id: number; kind: ContentKind; title: string; path: string; status: ContentStatus; updatedAt: string; syncError: string | null }
export interface Dashboard {
  kpis: {
    totalPages: number; totalPosts: number; published: number; submitted: number; drafts: number
    synced: number; pending: number; errors: number; postsLast30Days: number; postsPrevious30Days: number
  }
  postsPerMonth: { month: string; count: number }[]
  contentByCategory: { categoryId: number; category: string; draft: number; submitted: number; published: number }[]
  syncActivity: { date: string; pushes: number; pulls: number; failures: number }[]
  topTags: { tag: string; count: number }[]
  awaitingReview: ItemRef[]
  syncErrors: ItemRef[]
  recentlyEdited: ItemRef[]
  uncategorized: ItemRef[]
  contentGaps: { topicId: number; path: string }[]
  pageViews: { allTime: number | null; last30Days: number | null } | null
}
