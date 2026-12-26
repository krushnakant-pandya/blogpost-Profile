import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from './ui'

export function Pagination({ page, totalPages, totalCount, onPage }:
  { page: number; totalPages: number; totalCount: number; onPage: (p: number) => void }) {
  if (totalCount === 0) return null
  return (
    <nav className="flex items-center justify-between gap-3 border-t border-line px-4 py-2 text-sm text-muted" aria-label="Pagination">
      <span>{totalCount} item{totalCount === 1 ? '' : 's'}</span>
      <div className="flex items-center gap-1">
        <IconButton label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft className="size-4" /></IconButton>
        <span className="px-2">Page {page} of {Math.max(totalPages, 1)}</span>
        <IconButton label="Next page" disabled={page >= totalPages} onClick={() => onPage(page + 1)}><ChevronRight className="size-4" /></IconButton>
      </div>
    </nav>
  )
}
