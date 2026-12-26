import { useState, type ReactNode } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Code, Image as ImageIcon, Italic, Link as LinkIcon, List, ListOrdered,
  Minus, Quote, Redo2, RemoveFormatting, SquareCode, Strikethrough, Underline, Undo2,
} from 'lucide-react'
import { Modal } from '../common/Modal'
import { Button, Field, inputClass } from '../common/ui'

function Tool({ label, active, disabled, onClick, children }:
  { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onMouseDown={e => e.preventDefault()} onClick={onClick} disabled={disabled}
      aria-label={label} title={label} aria-pressed={active}
      className={`inline-flex size-8 items-center justify-center rounded text-[#444] transition-colors disabled:opacity-35 ${
        active ? 'bg-brand-soft text-brand' : 'hover:bg-black/5'}`}>
      {children}
    </button>
  )
}

const Sep = () => <span className="mx-1 h-5 w-px bg-line" aria-hidden />

/** Blogger-style formatting toolbar for the Compose view. */
export function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive('heading', { level: 2 }) ? 'h2' : e.isActive('heading', { level: 3 }) ? 'h3'
        : e.isActive('heading', { level: 4 }) ? 'h4' : 'p',
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'),
      code: e.isActive('code'), link: e.isActive('link'), bullet: e.isActive('bulletList'), ordered: e.isActive('orderedList'),
      quote: e.isActive('blockquote'), codeBlock: e.isActive('codeBlock'),
      left: e.isActive({ textAlign: 'left' }), center: e.isActive({ textAlign: 'center' }), right: e.isActive({ textAlign: 'right' }),
      canUndo: e.can().undo(), canRedo: e.can().redo(),
      href: (e.getAttributes('link').href as string | undefined) ?? '',
    }),
  })
  const [linkOpen, setLinkOpen] = useState(false)
  const [imageOpen, setImageOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [alt, setAlt] = useState('')
  const c = () => editor.chain().focus()

  const setBlock = (v: string) => {
    if (v === 'p') c().setParagraph().run()
    else c().setHeading({ level: Number(v[1]) as 2 | 3 | 4 }).run()
  }
  const applyLink = () => {
    const href = url.trim()
    if (!href) c().extendMarkRange('link').unsetLink().run()
    else c().extendMarkRange('link').setLink({ href: /^(https?:|mailto:|\/|#)/i.test(href) ? href : `https://${href}` }).run()
    setLinkOpen(false)
  }
  const applyImage = () => {
    if (url.trim()) c().setImage({ src: url.trim(), alt: alt.trim() || undefined }).run()
    setImageOpen(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-line bg-white px-2 py-1.5" role="toolbar" aria-label="Formatting">
      <Tool label="Undo (Ctrl+Z)" disabled={!s.canUndo} onClick={() => c().undo().run()}><Undo2 className="size-4" /></Tool>
      <Tool label="Redo (Ctrl+Y)" disabled={!s.canRedo} onClick={() => c().redo().run()}><Redo2 className="size-4" /></Tool>
      <Sep />
      <select value={s.block} onChange={e => setBlock(e.target.value)} aria-label="Text style"
        className="h-8 rounded border-0 bg-transparent px-2 text-sm hover:bg-black/5 focus:ring-2 focus:ring-brand/30">
        <option value="p">Normal</option>
        <option value="h2">Heading</option>
        <option value="h3">Subheading</option>
        <option value="h4">Minor heading</option>
      </select>
      <Sep />
      <Tool label="Bold (Ctrl+B)" active={s.bold} onClick={() => c().toggleBold().run()}><Bold className="size-4" /></Tool>
      <Tool label="Italic (Ctrl+I)" active={s.italic} onClick={() => c().toggleItalic().run()}><Italic className="size-4" /></Tool>
      <Tool label="Underline (Ctrl+U)" active={s.underline} onClick={() => c().toggleUnderline().run()}><Underline className="size-4" /></Tool>
      <Tool label="Strikethrough" active={s.strike} onClick={() => c().toggleStrike().run()}><Strikethrough className="size-4" /></Tool>
      <Sep />
      <Tool label="Link (Ctrl+K)" active={s.link} onClick={() => { setUrl(s.href); setLinkOpen(true) }}><LinkIcon className="size-4" /></Tool>
      <Tool label="Insert image" onClick={() => { setUrl(''); setAlt(''); setImageOpen(true) }}><ImageIcon className="size-4" /></Tool>
      <Sep />
      <Tool label="Align left" active={s.left} onClick={() => c().setTextAlign('left').run()}><AlignLeft className="size-4" /></Tool>
      <Tool label="Align center" active={s.center} onClick={() => c().setTextAlign('center').run()}><AlignCenter className="size-4" /></Tool>
      <Tool label="Align right" active={s.right} onClick={() => c().setTextAlign('right').run()}><AlignRight className="size-4" /></Tool>
      <Sep />
      <Tool label="Bulleted list" active={s.bullet} onClick={() => c().toggleBulletList().run()}><List className="size-4" /></Tool>
      <Tool label="Numbered list" active={s.ordered} onClick={() => c().toggleOrderedList().run()}><ListOrdered className="size-4" /></Tool>
      <Tool label="Quote" active={s.quote} onClick={() => c().toggleBlockquote().run()}><Quote className="size-4" /></Tool>
      <Tool label="Inline code" active={s.code} onClick={() => c().toggleCode().run()}><Code className="size-4" /></Tool>
      <Tool label="Code block" active={s.codeBlock} onClick={() => c().toggleCodeBlock().run()}><SquareCode className="size-4" /></Tool>
      <Tool label="Horizontal line" onClick={() => c().setHorizontalRule().run()}><Minus className="size-4" /></Tool>
      <Sep />
      <Tool label="Clear formatting" onClick={() => c().unsetAllMarks().clearNodes().run()}><RemoveFormatting className="size-4" /></Tool>

      <Modal open={linkOpen} onClose={() => setLinkOpen(false)} title="Link"
        footer={<>
          {s.link && <Button variant="danger" onClick={() => { setUrl(''); c().extendMarkRange('link').unsetLink().run(); setLinkOpen(false) }}>Remove link</Button>}
          <Button onClick={() => setLinkOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={applyLink}>Apply</Button>
        </>}>
        <form className="p-5" onSubmit={e => { e.preventDefault(); applyLink() }}>
          <Field label="Web address (URL)" htmlFor="link-url">
            <input id="link-url" autoFocus className={inputClass} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://" />
          </Field>
        </form>
      </Modal>

      <Modal open={imageOpen} onClose={() => setImageOpen(false)} title="Insert image from URL"
        footer={<>
          <Button onClick={() => setImageOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={applyImage} disabled={!url.trim()}>Insert</Button>
        </>}>
        <form className="space-y-4 p-5" onSubmit={e => { e.preventDefault(); applyImage() }}>
          <Field label="Image URL" htmlFor="img-url" hint="Use an image already hosted online, e.g. uploaded to Blogger or Google Photos.">
            <input id="img-url" autoFocus className={inputClass} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://…/image.jpg" />
          </Field>
          <Field label="Alt text" htmlFor="img-alt" hint="Describes the image for screen readers and search engines.">
            <input id="img-alt" className={inputClass} value={alt} onChange={e => setAlt(e.target.value)} />
          </Field>
          {url.trim() && <img src={url.trim()} alt="" className="max-h-48 rounded border border-line" />}
        </form>
      </Modal>
    </div>
  )
}
