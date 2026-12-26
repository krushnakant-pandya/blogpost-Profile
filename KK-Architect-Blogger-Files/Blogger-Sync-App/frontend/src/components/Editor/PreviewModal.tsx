import { useState } from 'react'
import { ChevronRight, Monitor, Smartphone, X } from 'lucide-react'
import { formatDate } from '../../lib/format'

export interface PreviewData {
  kind: 'post' | 'page'
  title: string
  html: string
  path: string[]          // Category, SubCategory, Topic
  labels: string[]
  date?: string | null
  summary?: string | null
}

/** Full-screen preview using the Blogger theme's article typography. */
export function PreviewModal({ data, onClose }: { data: PreviewData | null; onClose: () => void }) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  if (!data) return null
  const crumbs = ['Home', data.kind === 'post' ? 'Blog' : 'Knowledge Base', ...data.path.filter(p => p !== 'General')]

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#eceff1]" role="dialog" aria-modal="true" aria-label="Preview"
      onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-white px-4">
        <span className="text-sm font-bold">Preview</span>
        <span className="hidden text-xs text-muted sm:inline">How this {data.kind} will read on the blog. Nothing is published.</span>
        <div className="ml-auto flex items-center gap-1 rounded-lg bg-[#f3f3f3] p-0.5" role="group" aria-label="Preview width">
          {(['desktop', 'mobile'] as const).map(d => {
            const Icon = d === 'desktop' ? Monitor : Smartphone
            return (
              <button key={d} onClick={() => setDevice(d)} aria-pressed={device === d} aria-label={d === 'desktop' ? 'Desktop width' : 'Phone width'}
                className={`rounded-md p-1.5 ${device === d ? 'bg-white text-brand shadow-sm' : 'text-muted'}`}>
                <Icon className="size-4" />
              </button>
            )
          })}
        </div>
        <button autoFocus onClick={onClose} className="rounded-md p-1.5 text-muted hover:bg-black/5 hover:text-ink" aria-label="Close preview">
          <X className="size-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto py-6">
        <div className={`mx-auto bg-white shadow-sm transition-[max-width] ${device === 'mobile' ? 'max-w-[390px]' : 'max-w-[1040px]'}`}>
          <article className="px-6 py-10 sm:px-12" style={{ fontFamily: "'Open Sans', sans-serif" }}>
            <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1 text-[13px] text-[#616161]">
              {crumbs.map((c, i) => (
                <span key={i} className="inline-flex items-center gap-1">
                  {i > 0 && <ChevronRight className="size-3.5" aria-hidden />}
                  <span className={i === crumbs.length - 1 ? 'font-semibold text-[#242424]' : ''}>{c}</span>
                </span>
              ))}
            </nav>
            <h1 className={`mb-3 font-bold leading-tight text-[#242424] ${device === 'mobile' ? 'text-[28px]' : 'text-[40px]'}`}>
              {data.title || 'Untitled'}
            </h1>
            {(data.date || data.kind === 'post') && (
              <p className="mb-6 text-sm text-[#616161]">{data.date ? formatDate(data.date) : 'Not published yet'}</p>
            )}
            {data.summary && <p className="mb-8 text-xl leading-relaxed text-[#424242]">{data.summary}</p>}
            <div className="kb-article" dangerouslySetInnerHTML={{ __html: data.html || '<p><em>No content yet.</em></p>' }} />
            {data.labels.length > 0 && (
              <div className="mt-10 flex flex-wrap gap-2 border-t border-line pt-6">
                {data.labels.map(l => (
                  <span key={l} className="rounded-[10px] bg-[#f5f5f5] px-3 py-1.5 text-sm text-[#424242]">{l}</span>
                ))}
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  )
}
