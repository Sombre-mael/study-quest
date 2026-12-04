import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { cx } from '../lib/cx'

// The mascot mostly keeps still and now and then stretches, hops or leans,
// plus a short encouraging line. Tapping it asks for a hop right away, so the
// little creature answers whoever pokes it. CSS keyframes do the work, so the
// global "reduce motion" setting already turns all of it off.

type Gesture = 'hop' | 'sway' | 'stretch' | 'peek'

const gestureClass: Record<Gesture, string> = {
  hop: 'animate-mascot-hop',
  sway: 'animate-mascot-sway',
  stretch: 'animate-mascot-stretch',
  peek: 'animate-mascot-peek',
}
const gestures = Object.keys(gestureClass) as Gesture[]

const lines = [
  'Allez, un bloc de 25 minutes et c’est parti.',
  'Une séance cochée, une de moins.',
  'Tu avances, continue comme ça.',
  'Pense à boire un verre d’eau.',
  'La pause fait partie du travail.',
  'Les cartes se valident d’un clic sur la case.',
  'Je reste là, tu avances.',
]

function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

export function Mascot({ variant, greeting }: { variant: 'bust' | 'full'; greeting?: string }) {
  const [gesture, setGesture] = useState<Gesture | null>(null)
  const [line, setLine] = useState<string | null>(variant === 'full' ? (greeting ?? null) : null)
  const hold = useRef(0)
  const bubble = useRef(0)

  const play = useCallback(
    (next: Gesture, speak: boolean) => {
      window.clearTimeout(hold.current)
      window.clearTimeout(bubble.current)
      setGesture(next)
      hold.current = window.setTimeout(() => setGesture(null), 1700)
      if (speak && variant === 'full') {
        setLine(pick(lines))
        bubble.current = window.setTimeout(() => setLine(null), 4200)
      }
    },
    [variant],
  )

  useEffect(() => {
    let next = 0
    const loop = () => {
      play(pick(gestures), Math.random() < 0.5)
      next = window.setTimeout(loop, 8000 + Math.random() * 9000)
    }
    // The greeting gets a quiet moment to itself first.
    next = window.setTimeout(loop, greeting ? 8000 : 3000)
    return () => {
      window.clearTimeout(next)
      window.clearTimeout(hold.current)
      window.clearTimeout(bubble.current)
    }
  }, [greeting, play])

  const poke = () => play('hop', true)

  if (variant === 'bust') {
    return (
      <button type="button" onClick={poke} aria-label="Faire réagir la mascotte" title="Faire réagir la mascotte" className="block cursor-pointer">
        <img
          src="/mascot-bust.png"
          alt=""
          width={104}
          height={104}
          className={cx('pixelated block size-[clamp(64px,11vh,104px)] origin-bottom object-cover', gesture && gestureClass[gesture])}
        />
      </button>
    )
  }

  return (
    <div className="relative h-full w-full">
      <AnimatePresence>
        {line && (
          <motion.p
            key={line}
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="absolute top-0 right-0 z-10 w-[188px] border-2 border-ink bg-card px-3 py-2 text-[13px] leading-[1.35] text-ink shadow-card"
          >
            {line}
          </motion.p>
        )}
      </AnimatePresence>
      <div className={cx('absolute bottom-0 left-1/2 -translate-x-1/2', gesture ? undefined : 'animate-mascot-bob')}>
        <button type="button" onClick={poke} aria-label="Faire réagir la mascotte" title="Faire réagir la mascotte" className="block cursor-pointer">
          <img
            src="/mascot.png"
            alt=""
            width={124}
            height={290}
            className={cx('pixelated h-[290px] w-auto origin-bottom', gesture && gestureClass[gesture])}
          />
        </button>
      </div>
    </div>
  )
}
