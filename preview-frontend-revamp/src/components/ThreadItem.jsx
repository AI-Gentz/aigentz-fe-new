import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Pencil, Trash2, X } from 'lucide-react'

/**
 * One past conversation in the sidebar. The row is a real link (Ctrl/middle-click opens a new tab);
 * rename edits the title in place, delete asks for confirmation in the row.
 */
export default function ThreadItem({ conversation, selected, meta, onOpen, onRename, onDelete }) {
  const [mode, setMode] = useState('view') // view | rename | confirm
  const [draft, setDraft] = useState('')
  const inputRef = useRef(null)
  const title = conversation.title || 'Untitled conversation'

  useEffect(() => {
    if (mode === 'rename') inputRef.current?.select()
  }, [mode])

  const saveRename = (event) => {
    event.preventDefault()
    const next = draft.trim()
    setMode('view')
    if (next && next !== conversation.title) onRename(conversation, next)
  }

  if (mode === 'rename')
    return (
      <form className="ax-thread-row is-editing" onSubmit={saveRename}>
        <input
          ref={inputRef}
          className="ax-thread-input"
          value={draft}
          maxLength={120}
          aria-label="Conversation name"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => event.key === 'Escape' && setMode('view')}
        />
        <button type="submit" className="ax-thread-tool" aria-label="Save name">
          <Check size={14} aria-hidden="true" />
        </button>
        <button type="button" className="ax-thread-tool" aria-label="Cancel rename" onClick={() => setMode('view')}>
          <X size={14} aria-hidden="true" />
        </button>
      </form>
    )

  if (mode === 'confirm')
    return (
      <div className="ax-thread-row is-confirm" role="group" aria-label={`Delete ${title}?`}>
        <span className="ax-thread-confirm">Delete this chat?</span>
        <button type="button" className="ax-thread-confirm-yes" onClick={() => onDelete(conversation)}>
          Delete
        </button>
        <button type="button" className="ax-thread-confirm-no" onClick={() => setMode('view')} autoFocus>
          Keep
        </button>
      </div>
    )

  return (
    <div className={`ax-thread-row${selected ? ' is-selected' : ''}`}>
      <Link
        className={`ax-thread${selected ? ' is-selected' : ''}`}
        to={`/chat/${encodeURIComponent(conversation.id)}`}
        aria-current={selected ? 'page' : undefined}
        onClick={onOpen}
      >
        <strong>{title}</strong>
        <span>{meta}</span>
      </Link>
      <div className="ax-thread-tools">
        <button
          type="button"
          className="ax-thread-tool"
          aria-label={`Rename ${title}`}
          onClick={() => {
            setDraft(conversation.title || '')
            setMode('rename')
          }}
        >
          <Pencil size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ax-thread-tool is-danger"
          aria-label={`Delete ${title}`}
          onClick={() => setMode('confirm')}
        >
          <Trash2 size={13} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
