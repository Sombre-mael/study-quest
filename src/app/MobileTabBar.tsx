import { ChartColumn, Columns3, Map } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'

import { cx } from '../lib/cx'
import { Link } from '../lib/router'

/**
 * The phone navigation: three destinations a thumb can reach. Wide screens
 * keep the header links, so this bar is hidden from `md` up. The legacy quest
 * log and the planning's subjects are not destinations any more: objectives
 * own the first tab, and both live behind the header's "Plus" menu.
 */
export function MobileTabBar({ path }: { path: string }) {
  const tabs: { href: string; label: string; icon: ReactNode; active: boolean }[] = [
    { href: '/', label: 'Objectifs', icon: <Map />, active: path === '/' || path === '/monde' },
    {
      href: '/planning',
      label: 'Planning',
      icon: <Columns3 />,
      active: path === '/planning' || path === '/planning/semaine' || path === '/planning/mois' || path === '/week' || path === '/month' || path.startsWith('/focus/'),
    },
    { href: '/stats', label: 'Progrès', icon: <ChartColumn />, active: path === '/stats' },
  ]

  return (
    <nav
      aria-label="Navigation principale"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t-2 border-[#10201f] bg-[#04332f]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex max-w-[520px] px-2">
        {tabs.map((t) => (
          <li key={t.href} className="flex-1">
            <Link
              href={t.href}
              aria-current={t.active ? 'page' : undefined}
              aria-label={t.label}
              className={cx(
                'relative flex h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-semibold tracking-[0.08em] uppercase transition-[color,transform] duration-150 active:scale-95 [&_svg]:size-[19px]',
                t.active ? 'text-[#ffd166]' : 'text-white/80 hover:text-white',
              )}
            >
              {t.active && (
                <motion.span
                  aria-hidden
                  layoutId="tab-underline"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-x-4 top-0 h-[3px] bg-[#ffd166]"
                />
              )}
              {t.icon}
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
