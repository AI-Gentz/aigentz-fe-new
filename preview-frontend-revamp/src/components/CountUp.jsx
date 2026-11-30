import { useEffect, useRef, useState } from 'react'

const NUMBER = /-?\d[\d,]*(\.\d+)?/
const DURATION = 700
const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t))

/**
 * Counts the number inside a formatted string ("AED 12,345", "3.42x", "1.8%") up from zero
 * the first time a real value arrives. Text without a number renders as-is.
 * Skipped when the user prefers reduced motion. Screen readers get the final value only.
 */
export default function CountUp({ value }) {
  const text = String(value ?? '')
  const [frame, setFrame] = useState(null) // { for: text, shown } while counting
  const countedRef = useRef(false)

  useEffect(() => {
    const match = text.match(NUMBER)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!match || countedRef.current || reduce) return undefined

    countedRef.current = true
    const target = Number(match[0].replaceAll(',', ''))
    const decimals = match[1] ? match[1].length - 1 : 0
    const grouped = match[0].includes(',')
    const format = (n) =>
      grouped
        ? n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        : n.toFixed(decimals)
    const before = text.slice(0, match.index)
    const after = text.slice(match.index + match[0].length)

    let id
    let finished = false
    const start = performance.now()
    const tick = (now) => {
      const progress = easeOutExpo(Math.min((now - start) / DURATION, 1))
      if (progress < 1) {
        setFrame({ for: text, shown: before + format(target * progress) + after })
        id = requestAnimationFrame(tick)
      } else {
        finished = true
        setFrame(null)
      }
    }
    id = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(id)
      if (!finished) countedRef.current = false // interrupted (e.g. StrictMode remount): allow a rerun
    }
  }, [text])

  const shown = frame && frame.for === text ? frame.shown : text
  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{text}</span>
    </>
  )
}
