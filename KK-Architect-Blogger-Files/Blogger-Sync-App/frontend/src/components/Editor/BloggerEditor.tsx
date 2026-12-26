import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Image } from '@tiptap/extension-image'
import { TextAlign } from '@tiptap/extension-text-align'
import { Placeholder } from '@tiptap/extensions'
import { Code2, PenLine, TriangleAlert } from 'lucide-react'
import { Toolbar } from './Toolbar'
import { formatHtml, unsupportedTags } from './html'
import { ConfirmDialog } from '../common/Modal'

type Mode = 'compose' | 'html'

/**
 * Rich text editor with Blogger's "Compose view / HTML view" switch.
 * HTML that Compose cannot represent (div, iframe, table…) opens in HTML view and is
 * only simplified if the user confirms switching to Compose.
 */
export function BloggerEditor({ value, onChange, placeholder = 'Start writing…' }:
  { value: string; onChange: (html: string) => void; placeholder?: string }) {
  const [mode, setMode] = useState<Mode>(() => (unsupportedTags(value).length ? 'html' : 'compose'))
  const [source, setSource] = useState(() => formatHtml(value))
  const [confirmTags, setConfirmTags] = useState<string[] | null>(null)
  const lastEmitted = useRef(value)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true } }),
      Image.configure({ inline: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder }),
    ],
    content: mode === 'compose' ? value : '',
    editorProps: { attributes: { class: 'kb-article', 'aria-label': 'Post body', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: e }) => {
      const html = e.isEmpty ? '' : e.getHTML()
      lastEmitted.current = html
      onChange(html)
    },
  })

  // External value changes (e.g. after load or reset) flow into the active view.
  useEffect(() => {
    if (value === lastEmitted.current) return
    lastEmitted.current = value
    if (mode === 'compose') editor?.commands.setContent(value, { emitUpdate: false })
    else setSource(formatHtml(value))
  }, [value, mode, editor])

  const toHtml = () => {
    if (!editor) return
    setSource(formatHtml(editor.isEmpty ? '' : editor.getHTML()))
    setMode('html')
  }
  const toCompose = (force = false) => {
    if (!editor) return
    const tags = unsupportedTags(source)
    if (tags.length && !force) { setConfirmTags(tags); return }
    setConfirmTags(null)
    editor.commands.setContent(source, { emitUpdate: true })
    setMode('compose')
  }
  const onSource = (s: string) => {
    setSource(s)
    lastEmitted.current = s
    onChange(s)
  }

  const tab = (m: Mode, label: string, Icon: typeof PenLine, action: () => void) => (
    <button type="button" role="tab" aria-selected={mode === m} onClick={() => mode !== m && action()}
      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold ${
        mode === m ? 'bg-white text-accent shadow-sm ring-1 ring-line' : 'text-muted hover:text-ink'}`}>
      <Icon className="size-4" aria-hidden /> {label}
    </button>
  )

  return (
    <div className="kb-editor overflow-hidden rounded-xl border border-line bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-[#f7f7f7] px-2 py-1.5">
        <div role="tablist" aria-label="Editor view" className="flex gap-1">
          {tab('compose', 'Compose view', PenLine, () => toCompose())}
          {tab('html', 'HTML view', Code2, toHtml)}
        </div>
        {mode === 'html' && <span className="hidden text-xs text-muted sm:inline">Raw HTML is saved exactly as written.</span>}
      </div>

      {mode === 'compose' && editor && <Toolbar editor={editor} />}
      <div className={mode === 'compose' ? '' : 'hidden'}><EditorContent editor={editor} /></div>
      {mode === 'html' && (
        <textarea value={source} onChange={e => onSource(e.target.value)} spellCheck={false} aria-label="HTML source"
          className="block min-h-[480px] w-full resize-y border-0 bg-[#fbfbfb] p-5 font-mono text-[13.5px] leading-relaxed text-[#1f2937] outline-none" />
      )}

      <ConfirmDialog open={!!confirmTags} title="Switch to Compose view?" confirmLabel="Switch and simplify"
        onClose={() => setConfirmTags(null)} onConfirm={() => toCompose(true)}
        message={<p className="flex gap-2"><TriangleAlert className="size-5 shrink-0 text-amber-600" aria-hidden />
          <span>This HTML uses elements Compose view can’t edit: <strong>{confirmTags?.join(', ')}</strong>.
            Switching will simplify or remove them. Stay in HTML view to keep them exactly.</span></p>} />
    </div>
  )
}
