import { useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router'
import { FilePlus2, Menu, PenLine, X } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { Button } from '../common/ui'

export function AppShell() {
  const [drawer, setDrawer] = useState(false)
  const navigate = useNavigate()
  return (
    <div className="flex h-full flex-col">
      <header className="z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-white px-3 sm:px-4">
        <button className="rounded-md p-2 text-muted hover:bg-black/5 lg:hidden" onClick={() => setDrawer(true)} aria-label="Open menu">
          <Menu className="size-5" />
        </button>
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="size-8" />
          <span className="text-[17px] font-bold whitespace-nowrap text-ink">Blogger Sync <span className="hidden font-normal text-muted min-[420px]:inline">KB</span></span>
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden sm:block">
            <Button variant="secondary" icon={<FilePlus2 className="size-4" />} onClick={() => navigate('/pages/new')}>New page</Button>
          </span>
          <Button variant="accent" icon={<PenLine className="size-4" />} onClick={() => navigate('/posts/new')}>New post</Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-64 shrink-0 border-r border-line bg-[#fafafa] lg:block">
          <Sidebar />
        </aside>

        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-[#fafafa] shadow-xl">
              <div className="flex justify-end p-2">
                <button className="rounded-md p-2 text-muted hover:bg-black/5" onClick={() => setDrawer(false)} aria-label="Close menu">
                  <X className="size-5" />
                </button>
              </div>
              <div className="h-[calc(100%-3.5rem)]"><Sidebar onNavigate={() => setDrawer(false)} /></div>
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
