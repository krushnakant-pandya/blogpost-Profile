import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Link } from 'react-router'
import { AppShell } from './components/Layout/AppShell'
import { HierarchyProvider } from './hooks/hierarchy'
import { ToastProvider } from './hooks/toast'
import { PostsList } from './pages/PostsList'
import { PagesList } from './pages/PagesList'
import { TaxonomyManager } from './pages/TaxonomyManager'
import { BloggerSettings } from './pages/BloggerSettings'
import { SyncCenter } from './pages/SyncCenter'
import { EmptyState, Spinner } from './components/common/ui'

// Heavy screens load on demand: editor (TipTap), dashboard (Recharts), explorer (dnd-kit).
const ContentEditor = lazy(() => import('./pages/ContentEditor').then(m => ({ default: m.ContentEditor })))
const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })))
const HierarchyExplorer = lazy(() => import('./pages/HierarchyExplorer').then(m => ({ default: m.HierarchyExplorer })))
const L = (node: ReactNode) => <Suspense fallback={<Spinner />}>{node}</Suspense>

function Root() {
  return (
    <ToastProvider>
      <HierarchyProvider>
        <AppShell />
      </HierarchyProvider>
    </ToastProvider>
  )
}

function NotFound() {
  return (
    <EmptyState title="Page not found">
      <Link to="/" className="text-brand hover:underline">Back to the dashboard</Link>
    </EmptyState>
  )
}

// Data router: needed for the editor's unsaved-changes guard (useBlocker).
export const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/', element: L(<Dashboard />) },
      { path: '/posts', element: <PostsList /> },
      { path: '/posts/new', element: L(<ContentEditor key="new-post" kind="post" />) },
      { path: '/posts/:id', element: L(<ContentEditor kind="post" />) },
      { path: '/pages', element: <PagesList /> },
      { path: '/pages/new', element: L(<ContentEditor key="new-page" kind="page" />) },
      { path: '/pages/:id', element: L(<ContentEditor kind="page" />) },
      { path: '/hierarchy', element: L(<HierarchyExplorer />) },
      { path: '/taxonomy', element: <TaxonomyManager /> },
      { path: '/sync', element: <SyncCenter /> },
      { path: '/settings/blogger', element: <BloggerSettings /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])
