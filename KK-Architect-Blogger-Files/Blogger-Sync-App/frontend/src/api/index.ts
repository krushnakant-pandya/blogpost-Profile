import { api } from './client'
import type {
  BloggerStatus, Category, CategoryNode, CategoryUpsert, ContentFilter, Dashboard, MoveResult, PageDetail,
  PageListItem, PageUpsert, Paged, PostDetail, PostFilter, PostListItem, PostUpsert, SubCategory,
  SubCategoryUpsert, PullItemResult, SyncCompare, SyncLog, SyncSummary, TaxonomyChangeResult, Topic, TopicUpsert, WorkflowActionName,
} from '../types'

export { ApiError } from './client'

export const taxonomyApi = {
  categories: () => api.get<Category[]>('/categories'),
  createCategory: (d: CategoryUpsert) => api.post<Category>('/categories', d),
  updateCategory: (id: number, d: CategoryUpsert) => api.put<TaxonomyChangeResult<Category>>(`/categories/${id}`, d),
  deleteCategory: (id: number) => api.del(`/categories/${id}`),
  reorderCategories: (ids: number[]) => api.put<void>('/categories/reorder', { ids }),

  subCategories: (categoryId?: number) => api.get<SubCategory[]>('/subcategories', { categoryId }),
  createSubCategory: (d: SubCategoryUpsert) => api.post<SubCategory>('/subcategories', d),
  updateSubCategory: (id: number, d: SubCategoryUpsert) => api.put<TaxonomyChangeResult<SubCategory>>(`/subcategories/${id}`, d),
  deleteSubCategory: (id: number) => api.del(`/subcategories/${id}`),
  reorderSubCategories: (ids: number[]) => api.put<void>('/subcategories/reorder', { ids }),

  topics: (subCategoryId?: number) => api.get<Topic[]>('/topics', { subCategoryId }),
  createTopic: (d: TopicUpsert) => api.post<Topic>('/topics', d),
  updateTopic: (id: number, d: TopicUpsert) => api.put<TaxonomyChangeResult<Topic>>(`/topics/${id}`, d),
  deleteTopic: (id: number) => api.del(`/topics/${id}`),
  reorderTopics: (ids: number[]) => api.put<void>('/topics/reorder', { ids }),
}

export const hierarchyApi = {
  tree: (includeItems = false) => api.get<CategoryNode[]>('/hierarchy/tree', { includeItems }),
  move: (kind: 'subcategory' | 'topic', id: number, newParentId: number, displayOrder?: number) =>
    api.post<MoveResult>('/hierarchy/move', { kind, id, newParentId, displayOrder }),
}

export const pagesApi = {
  list: (f: ContentFilter = {}) => api.get<PageListItem[]>('/pages', { ...f }),
  get: (id: number) => api.get<PageDetail>(`/pages/${id}`),
  create: (d: PageUpsert) => api.post<PageDetail>('/pages', d),
  update: (id: number, d: PageUpsert) => api.put<PageDetail>(`/pages/${id}`, d),
  remove: (id: number, deleteOnBlogger = false) => api.del(`/pages/${id}`, { deleteOnBlogger }),
  reorder: (ids: number[]) => api.put<void>('/pages/reorder', { ids }),
  move: (ids: number[], topicId: number) => api.post<MoveResult>('/pages/move', { ids, topicId }),
  transition: (id: number, action: Exclude<WorkflowActionName, 'update'>, d?: PageUpsert) =>
    api.post<PageDetail>(`/pages/${id}/${action}`, action === 'revert-to-draft' ? undefined : d),
  sync: (id: number) => api.post<PageDetail>(`/pages/sync/${id}`),
}

export const postsApi = {
  list: (f: PostFilter = {}) => api.get<Paged<PostListItem>>('/posts', { ...f }),
  tags: () => api.get<string[]>('/posts/tags'),
  get: (id: number) => api.get<PostDetail>(`/posts/${id}`),
  create: (d: PostUpsert) => api.post<PostDetail>('/posts', d),
  update: (id: number, d: PostUpsert) => api.put<PostDetail>(`/posts/${id}`, d),
  remove: (id: number, deleteOnBlogger = false) => api.del(`/posts/${id}`, { deleteOnBlogger }),
  move: (ids: number[], topicId: number) => api.post<MoveResult>('/posts/move', { ids, topicId }),
  transition: (id: number, action: Exclude<WorkflowActionName, 'update'>, d?: PostUpsert) =>
    api.post<PostDetail>(`/posts/${id}/${action}`, action === 'revert-to-draft' ? undefined : d),
  sync: (id: number) => api.post<PostDetail>(`/posts/sync/${id}`),
}

export const syncApi = {
  status: () => api.get<BloggerStatus>('/blogger-sync/status'),
  connectUrl: () => api.get<{ url: string }>('/blogger-sync/connect'),
  disconnect: () => api.post<void>('/blogger-sync/disconnect'),
  pullAll: () => api.post<SyncSummary>('/blogger-sync/pull-all'),
  pushAll: () => api.post<SyncSummary>('/blogger-sync/push-all'),
  compare: () => api.get<SyncCompare>('/blogger-sync/compare'),
  pull: (kind: 'post' | 'page', bloggerId: string) =>
    api.post<PullItemResult>(`/blogger-sync/pull/${kind}/${encodeURIComponent(bloggerId)}`),
  log: (take = 50) => api.get<SyncLog[]>('/blogger-sync/log', { take }),
}

export const dashboardApi = {
  get: () => api.get<Dashboard>('/dashboard'),
}
