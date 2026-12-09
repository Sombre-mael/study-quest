import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cx } from '../lib/cx'

/**
 * A label with its pictogram: the short form of what used to be a sentence.
 * The panels show facts as tags, never as prose.
 */
export function Tag({
  icon: Icon,
  tone = 'plain',
  className,
  children,
}: {
  icon?: LucideIcon
  tone?: 'plain' | 'gold' | 'quiet' | 'soft'
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 border-2 px-2 py-0.5 text-[11.5px] leading-[1.3] font-semibold whitespace-nowrap',
        tone === 'plain' && 'border-[#10201f]/25 bg-white text-ink',
        tone === 'gold' && 'border-[#10201f] bg-[#ffd166] text-[#10201f]',
        tone === 'soft' && 'border-[#10201f]/15 bg-[#fff8e6] text-ink',
        tone === 'quiet' && 'border-[#10201f]/12 bg-transparent text-ink-soft',
        className,
      )}
    >
      {Icon && <Icon className="size-3.5 shrink-0" aria-hidden />}
      {children}
    </span>
  )
}

/** A column of tags: the legend of a panel, in place of its paragraph. */
export function TagList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cx('flex flex-wrap gap-1.5', className)}>{children}</ul>
}

export function TagItem({ children }: { children: ReactNode }) {
  return <li className="flex">{children}</li>
}
