import { BookOpen, ContactRound, UserRound, CalendarCheck, CalendarDays, CalendarRange, ChartColumn, Cloud, Columns3, Download, Eraser, Map, MoreHorizontal, Palette, Printer, RotateCcw, Settings2, Shapes, ShieldAlert, ShieldCheck, Upload } from 'lucide-react'
import { useRef, useState, type ReactElement } from 'react'

import { Segmented } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { Logo } from '../components/Logo'
import { Menu } from '../components/Menu'
import { copy } from '../data'
import { cx } from '../lib/cx'
import type { GameState } from '../lib/game'
import { Link, navigate } from '../lib/router'
import type { StoragePersistence } from '../lib/storage'

export type PlannerView = 'days' | 'week' | 'month'
export const viewPaths: Record<PlannerView, string> = { days: '/planning', week: '/planning/semaine', month: '/planning/mois' }
const viewLabels: Record<PlannerView, string> = { days: 'Jours', week: 'Semaine', month: 'Mois' }
const viewIcons: Record<PlannerView, ReactElement> = { days: <Columns3 aria-hidden />, week: <CalendarRange aria-hidden />, month: <CalendarDays aria-hidden /> }

/** One switcher above the calendar at every screen size. */
export function ViewSwitcher({ view, name, anchor }: { view: PlannerView; name: string; anchor?: string | null }) {
  return (
    <Segmented
      name={name}
      tone="glass"
      size="sm"
      value={view}
      options={['days', 'week', 'month'] as PlannerView[]}
      onChange={(v) => navigate(viewPaths[v] + (anchor ? `?d=${anchor}` : ''))}
      format={(v) => (
        <>
          {viewIcons[v]}
          {viewLabels[v]}
        </>
      )}
    />
  )
}

function NavLink({ href, active, icon, children }: { href: string; active: boolean; icon: ReactElement; children: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      aria-label={children}
      className={cx(
        'inline-flex h-9 items-center gap-1.5 rounded-[2px] px-3 text-[14px] font-medium transition-colors max-md:hidden [&_svg]:size-4',
        active ? 'bg-white/18 text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)]' : 'text-white/88 hover:bg-white/12 hover:text-white',
      )}
    >
      {icon}
      <span className="max-lg:sr-only">{children}</span>
    </Link>
  )
}

export function AppHeader({
  path,
  view,
  anchor,
  empty,
  connected,
  game,
  onSettings,
  onFresh,
  onSample,
  onExport,
  onImport,
  onAccount,
  persistence,
}: {
  path: string
  view: PlannerView | null
  anchor: string | null
  empty: boolean
  connected: boolean
  game: GameState
  onSettings: () => void
  onFresh: () => void
  onSample: () => void
  onExport: () => void
  onImport: () => void
  onAccount: () => void
  persistence: StoragePersistence
}) {
  const more = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  // A quiet line so the export reads as a safety net, not a random button.
  const storageNote =
    persistence === 'persistent'
      ? ({ type: 'note', label: 'Stockage persistant', icon: <ShieldCheck />, title: 'Le navigateur s’est engagé à garder tes données. Un export de temps en temps reste une bonne habitude.' } as const)
      : persistence === 'checking'
        ? null
        : ({
            type: 'note',
            label: 'Stockage non persistant',
            icon: <ShieldAlert />,
            warn: true,
            title: 'Ce navigateur peut effacer tes données (mode privé, espace disque, nettoyage). Exporte une sauvegarde pour la garder.',
          } as const)
  return (
    <header className="app-top no-print relative z-20 flex h-[62px] shrink-0 items-center justify-between gap-3 px-[clamp(16px,2.8vw,40px)]">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <Logo label={copy.brand} />
      </div>
      <nav aria-label="Navigation principale" className="flex items-center gap-1 sm:gap-1.5">
        <NavLink href="/" active={path === '/' || path === '/monde'} icon={<Map aria-hidden />}>
          Objectifs
        </NavLink>
        <NavLink href="/planning" active={view !== null} icon={<Columns3 aria-hidden />}>
          Planning
        </NavLink>
        <NavLink href="/stats" active={path === '/stats'} icon={<ChartColumn aria-hidden />}>
          Progrès
        </NavLink>
        <NavLink href="/personnage" active={path === '/personnage'} icon={<ContactRound aria-hidden />}>
          Personnage
        </NavLink>
        <button type="button" className="account-entry" onClick={onAccount}>
          <UserRound size={17} aria-hidden />
          {connected || !empty ? 'Mon compte' : 'Se connecter'}
        </button>
        {!empty && (
          <Link href="/quests" className="journal-entry" aria-label="Journal de jeu" aria-current={path === '/quests' ? 'page' : undefined}
            title={`Journal de jeu · ${game.level.xp} XP · ${game.goal.minutes}/${game.goal.target} min`}>
            <BookOpen aria-hidden size={19} />
            {game.chest.available && <span className="journal-prize"><span className="sr-only">Coffre disponible</span></span>}
          </Link>
        )}
        <IconButton ref={more} tone="dark" label="Plus" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <MoreHorizontal />
        </IconButton>
        <Menu
          label="Plus"
          anchor={more.current}
          open={open}
          onClose={() => setOpen(false)}
          items={[
            { label: 'Journal de jeu', icon: <BookOpen />, onSelect: () => navigate('/quests') },
            { label: 'Domaines du planning…', icon: <Shapes />, onSelect: () => navigate('/subjects') },
            { label: 'Ton temps et le minuteur…', icon: <Settings2 />, onSelect: onSettings },
            { label: 'Compte et synchronisation…', icon: <Cloud />, onSelect: onAccount },
            { label: 'Revue de la semaine…', icon: <CalendarCheck />, onSelect: () => navigate('/revue') },
            { label: 'Imprimer cette semaine', icon: <Printer />, onSelect: () => navigate(`/print${anchor ? `?d=${anchor}` : ''}`) },
            { label: 'Guide de style', icon: <Palette />, onSelect: () => navigate('/styleguide') },
            { type: 'separator' },
            ...(storageNote ? [storageNote] : []),
            { label: 'Exporter mes données', icon: <Download />, onSelect: onExport },
            { label: 'Importer une sauvegarde…', icon: <Upload />, onSelect: onImport },
            { type: 'separator' },
            empty
              ? { label: 'Charger un monde d’exemple', icon: <RotateCcw />, onSelect: onSample }
              : { label: 'Repartir de zéro', icon: <Eraser />, danger: true, onSelect: onFresh },
          ]}
        />
      </nav>
    </header>
  )
}
