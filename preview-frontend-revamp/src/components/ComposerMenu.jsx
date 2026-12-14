import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { useEscapeKey } from '../hooks/useEscapeKey'

/**
 * A compact dropdown for the chat composer. Opens upwards, closes on outside click or Escape,
 * and supports arrow-key navigation between options.
 * options: [{ value, label, hint?, dot?, icon? }]
 */
/** An option's colour dot or icon; falls back to the menu's own icon. */
function OptionMark({ option, fallback }) {
  if (option.dot) return <span className="ax-chip-dot" style={{ background: option.dot }} aria-hidden="true" />
  const Mark = option.icon || fallback
  return Mark ? <Mark size={14} className="ax-chip-icon" aria-hidden="true" /> : null
}

export default function ComposerMenu({ label, icon: Icon, value, options, onChange, disabled = false }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const listRef = useRef(null)
  const id = useId()
  const current = options.find((option) => option.value === value) || options[0]

  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) buttonRef.current?.focus()
  }

  useEscapeKey(open, () => close())

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    listRef.current?.querySelector('[aria-checked="true"]')?.focus()
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const choose = (next) => {
    close()
    if (next !== value) onChange(next)
  }

  const onListKeyDown = (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = [...listRef.current.querySelectorAll('[role="menuitemradio"]')]
    const index = items.indexOf(document.activeElement)
    const step = event.key === 'ArrowDown' ? 1 : -1
    items[(index + step + items.length) % items.length]?.focus()
  }

  return (
    <div className="ax-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`ax-chip${open ? ' is-open' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`${label}: ${current.label}`}
        disabled={disabled}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <OptionMark option={current} fallback={Icon} />
        <span>{current.label}</span>
        <ChevronDown size={13} className="ax-chip-caret" aria-hidden="true" />
      </button>
      {open && (
        <div className="ax-menu-list" role="menu" id={id} aria-label={label} ref={listRef} onKeyDown={onListKeyDown}>
          <div className="ax-menu-title">{label}</div>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={option.value === value}
              className="ax-menu-item"
              onClick={() => choose(option.value)}
            >
              <OptionMark option={option} />
              <span className="ax-menu-text">
                <strong>{option.label}</strong>
                {option.hint && <small>{option.hint}</small>}
              </span>
              {option.value === value && <Check size={14} className="ax-menu-check" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
