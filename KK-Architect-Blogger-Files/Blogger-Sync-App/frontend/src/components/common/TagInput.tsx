import { useId, useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'

/** Chips input: Enter or comma adds a tag, Backspace on empty removes the last. */
export function TagInput({ value, onChange, suggestions = [], id }:
  { value: string[]; onChange: (tags: string[]) => void; suggestions?: string[]; id?: string }) {
  const [text, setText] = useState('')
  const listId = useId()

  const add = (raw: string) => {
    const tags = raw.split(',').map(t => t.trim()).filter(Boolean)
    const next = [...value]
    for (const t of tags) if (!next.some(x => x.toLowerCase() === t.toLowerCase())) next.push(t)
    onChange(next)
    setText('')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && text.trim()) { e.preventDefault(); add(text) }
    else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
  }

  return (
    <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-line bg-white px-2 py-1 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
      {value.map(t => (
        <span key={t} className="inline-flex items-center gap-1 rounded bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-dark">
          {t}
          <button type="button" onClick={() => onChange(value.filter(x => x !== t))} aria-label={`Remove tag ${t}`}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input id={id} list={listId} value={text} onChange={e => setText(e.target.value)} onKeyDown={onKey}
        onBlur={() => text.trim() && add(text)}
        placeholder={value.length ? '' : 'Add tags, press Enter'}
        className="min-w-[8rem] flex-1 border-0 bg-transparent py-1 text-sm outline-none" />
      <datalist id={listId}>
        {suggestions.filter(s => !value.includes(s)).map(s => <option key={s} value={s} />)}
      </datalist>
    </div>
  )
}
