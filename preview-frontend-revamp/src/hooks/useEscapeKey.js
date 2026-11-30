import { useEffect, useRef } from 'react'

/** Calls onEscape when Escape is pressed while active is true (for dialogs). */
export function useEscapeKey(active, onEscape) {
  // Keep the latest handler without re-subscribing on every render
  const handlerRef = useRef(onEscape)
  useEffect(() => {
    handlerRef.current = onEscape
  })

  useEffect(() => {
    if (!active) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') handlerRef.current()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [active])
}
