import { useHierarchy } from '../../hooks/hierarchy'
import { inputClass } from './ui'

/** Select a Topic, shown as "Category › SubCategory › Topic", grouped by Category. */
export function HierarchyPicker({ value, onChange, id, includeInactive = false }:
  { value: number | ''; onChange: (topicId: number) => void; id?: string; includeInactive?: boolean }) {
  const { tree } = useHierarchy()
  return (
    <select id={id} className={inputClass} value={value} onChange={e => onChange(Number(e.target.value))}>
      <option value="" disabled>Choose a topic…</option>
      {tree.filter(c => includeInactive || c.isActive).map(c => (
        <optgroup key={c.id} label={c.name}>
          {c.subCategories.filter(s => includeInactive || s.isActive).flatMap(s =>
            s.topics.filter(t => includeInactive || t.isActive || t.id === value).map(t => (
              <option key={t.id} value={t.id}>{`${c.name} › ${s.name} › ${t.name}`}</option>
            )))}
        </optgroup>
      ))}
    </select>
  )
}
