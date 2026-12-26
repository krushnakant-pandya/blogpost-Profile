import { useState } from 'react'
import { Modal } from './Modal'
import { HierarchyPicker } from './HierarchyPicker'
import { Button, Field } from './ui'

/** Pick a target Topic for one or more Pages/Posts. */
export function MoveDialog({ open, count, kind, onClose, onMove }:
  { open: boolean; count: number; kind: 'post' | 'page'; onClose: () => void; onMove: (topicId: number) => Promise<void> }) {
  const [topicId, setTopicId] = useState<number | ''>('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (topicId === '') return
    setBusy(true)
    try { await onMove(topicId); onClose() } finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title={`Move ${count} ${kind}${count === 1 ? '' : 's'}`}
      footer={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" busy={busy} disabled={topicId === ''} onClick={submit}>Move</Button>
      </>}>
      <div className="space-y-3 p-5 text-sm">
        <Field label="New topic" htmlFor="move-topic">
          <HierarchyPicker id="move-topic" value={topicId} onChange={setTopicId} />
        </Field>
        <p className="text-muted">Items already on Blogger will show “Pending sync” until you push them, so their {kind === 'post' ? 'labels' : 'hidden topic marker'} match the new place.</p>
      </div>
    </Modal>
  )
}
