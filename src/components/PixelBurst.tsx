import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'

// A handful of pixel squares thrown from a point on screen: the reward for
// checking a session off. It is decoration only, drawn above everything for
// under a second, and skipped entirely when the browser asks for less motion.

const colors = ['#ffd166', '#7ce0d3', '#fdf8ec', '#8b5cf6', '#19a093']
const count = 14

export function PixelBurst({ x, y, onDone }: { x: number; y: number; onDone: () => void }) {
  const reduce = useReducedMotion()
  // The parent hands a fresh callback each render; keep the timer stable.
  const done = useRef(onDone)
  done.current = onDone
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        // Even fan, nudged so no two bursts look stamped from a template.
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5
        const distance = 44 + Math.random() * 48
        return {
          id: i,
          dx: Math.cos(angle) * distance,
          dy: Math.sin(angle) * distance - 22,
          size: 4 + Math.round(Math.random() * 3),
          color: colors[i % colors.length],
          delay: Math.random() * 0.07,
          spin: -120 + Math.random() * 240,
        }
      }),
    [],
  )

  useEffect(() => {
    if (reduce) {
      done.current()
      return
    }
    const t = window.setTimeout(() => done.current(), 900)
    return () => window.clearTimeout(t)
  }, [reduce])

  if (reduce) return null

  return createPortal(
    <div aria-hidden className="pointer-events-none fixed z-[70] print:hidden" style={{ left: x, top: y }}>
      {bits.map((b) => (
        <motion.span
          key={b.id}
          className="absolute block"
          style={{ width: b.size, height: b.size, backgroundColor: b.color, boxShadow: '0 0 0 2px rgb(16 32 31 / 0.28)' }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
          animate={{ x: b.dx, y: b.dy + 34, opacity: 0, scale: 0.45, rotate: b.spin }}
          transition={{ duration: 0.7, delay: b.delay, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>,
    document.body,
  )
}
