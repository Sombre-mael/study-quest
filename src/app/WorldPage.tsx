import { ArrowRight, Cloud, Compass, Plus, Sparkles, Star, Trash2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'

import { Button } from '../components/Button'
import { Field, FieldGroup, Input, Segmented } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { subjectIcons, type Item, type LogEntry } from '../data'
import { ATTRIBUTES } from '../lib/attributes'
import { cx } from '../lib/cx'
import { domainOf, goalNotionId, LIFE_DOMAINS, makeGoal, type Goal, type LifeDomainId, type Quest } from '../lib/quest'
import { Link } from '../lib/router'
import { inkFor } from '../lib/subjects'
import { deriveWorld, type Attributes, type Notion, type NotionState, type Zone } from '../lib/world'
import { PageShell } from './PageShell'

// The world: the life domains a player actually lives in, with the quests
// their objectives forged. The planner's own history is the ground beneath,
// in one quiet zone, so the map reads like a life and not a timetable.
// Every quest opens its épreuve; nothing here changes the planning screens.

const TILE: Record<NotionState, { bg: string; ink: string; icon: ReactNode; label: string }> = {
  mastered: { bg: '#ffd166', ink: '#10201f', icon: <Sparkles className="size-7" aria-hidden />, label: 'maîtrisée' },
  seen: { bg: '#eeebfb', ink: '#10201f', icon: <Star className="size-7" aria-hidden />, label: 'reconnue' },
  fog: { bg: '#e6e0d0', ink: '#566463', icon: <Cloud className="size-7" aria-hidden />, label: 'brouillard' },
}

const QUEST_STATE: Record<NotionState, string> = { fog: 'À ouvrir', seen: 'Avance', mastered: 'Maîtrisée' }

export function WorldPage({ items, log, quest, today, onSaveQuest }: {
  items: Item[]
  log: LogEntry[]
  quest: Quest
  today: string
  onSaveQuest: (quest: Quest) => void
}) {
  const world = useMemo(() => deriveWorld({ items, log, quest }, today), [items, log, quest, today])
  const terrain = world.zones.find((zone) => zone.origin === 'terrain')
  const domainZones = world.zones.filter((zone) => zone.origin === 'domain')
  const openDomains = new Set(domainZones.map((zone) => zone.id))
  const closedDomains = LIFE_DOMAINS.filter((domain) => !openDomains.has(domain.id))
  const goalNotions = useMemo(() => {
    const map = new Map<string, Notion>()
    for (const zone of world.zones) for (const notion of zone.notions) if (notion.goalId) map.set(notion.goalId, notion)
    return map
  }, [world])

  return (
    <PageShell>
      <header className="pt-6">
        <p className="text-[12px] font-semibold tracking-[0.18em] text-[#ffd166] uppercase">Ton monde</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[clamp(22px,6vw,30px)] leading-[1.25] text-white">Tes objectifs</h1>
            <p className="mt-2 max-w-[52ch] text-[15px] text-white/85">
              {world.counts.goals > 0
                ? `${world.counts.goals} ${world.counts.goals === 1 ? 'quête' : 'quêtes'} dans ${domainZones.length} domaine${domainZones.length > 1 ? 's' : ''} · ${world.counts.mastered} maîtrisée${world.counts.mastered > 1 ? 's' : ''} · ${world.counts.plays} épreuve${world.counts.plays > 1 ? 's' : ''}${world.counts.days ? ` · ${world.counts.days} jours d’actes` : ''}.`
                : 'Un objectif écrit devient une quête. Il n’y en a pas encore.'}
            </p>
            <p className="mt-1.5 max-w-[52ch] text-[13px] text-white/70">
              Cinq domaines font la carte. Le planning reste le terrain, sous les quêtes.
            </p>
          </div>
          <span className="border-2 border-[#10201f] bg-white px-3 py-1.5 font-display text-[11px] text-teal-900 shadow-[3px_3px_0_rgb(2_22_20/0.45)]">
            NIV. {world.level}
          </span>
        </div>
      </header>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5">
          <GoalsPanel quest={quest} notions={goalNotions} today={today} onSaveQuest={onSaveQuest} />
          <div className="flex items-baseline justify-between gap-3 px-1">
            <h2 className="font-display text-[12px] tracking-[0.14em] text-white">TES DOMAINES DE VIE</h2>
            <span className="text-[12px] text-white/70">
              {domainZones.length} / {LIFE_DOMAINS.length} ouverts
            </span>
          </div>
          {domainZones.map((zone) => (
            <ZoneCard key={zone.id} zone={zone} />
          ))}
          {domainZones.length === 0 && (
            <p className="border-2 border-dashed border-white/40 px-3 py-4 text-[13px] text-white/80">
              Aucun domaine ouvert. Écris un objectif : il ouvrira le domaine qu’il touche.
            </p>
          )}
          {closedDomains.length > 0 && (
            <section className="border-2 border-white/35 bg-white/5 p-4 text-white/80">
              <h3 className="font-display text-[10px] tracking-[0.12em] text-white">DOMAINES ENCORE FERMÉS</h3>
              <ul className="mt-2 grid gap-1.5 text-[12.5px] sm:grid-cols-2">
                {closedDomains.map((domain) => (
                  <li key={domain.id} className="flex items-start gap-2">
                    <span className="mt-1 size-2 shrink-0 border border-[#10201f]" style={{ backgroundColor: domain.color }} aria-hidden />
                    <span>
                      <span className="font-semibold text-white">{domain.name}</span> · {domain.purpose}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {terrain && (
            <div className="mt-2 grid gap-2">
              <p className="px-1 text-[12.5px] text-white/75">
                <span className="font-semibold text-white/90">Le terrain.</span> Ce que le planning avait déjà travaillé, hors de tes domaines. Les
                quêtes, elles, vivent plus haut.
              </p>
              <ZoneCard zone={terrain} />
            </div>
          )}
        </div>

        <aside className="grid gap-5">
          <CharacterCard attributes={world.attributes} sum={world.sum} level={world.level} />
          <TrialNote plays={world.counts.plays} cards={world.counts.cards} />
        </aside>
      </div>
    </PageShell>
  )
}

/** The only place an objective is written. One goal, one quest. */
function GoalsPanel({ quest, notions, today, onSaveQuest }: {
  quest: Quest
  notions: Map<string, Notion>
  today: string
  onSaveQuest: (quest: Quest) => void
}) {
  const [title, setTitle] = useState('')
  const [identity, setIdentity] = useState('')
  const [domainId, setDomainId] = useState<LifeDomainId>('esprit')

  const add = () => {
    const clean = title.trim()
    if (!clean) return
    const goal = makeGoal({ title: clean, identity, domainId, date: today })
    onSaveQuest({ ...quest, goals: [...quest.goals, goal] })
    setTitle('')
    setIdentity('')
  }

  // Moving a goal moves its quest and its whole history with it: cards and
  // plays follow the goal, never a fixed zone.
  const move = (goal: Goal, next: LifeDomainId) => {
    if (goal.domainId === next) return
    onSaveQuest({ ...quest, goals: quest.goals.map((it) => (it.id === goal.id ? { ...it, domainId: next } : it)) })
  }

  const remove = (goal: Goal) => {
    const notionId = goalNotionId(goal.id)
    const memory = { ...quest.memory }
    delete memory[notionId]
    onSaveQuest({
      ...quest,
      goals: quest.goals.filter((it) => it.id !== goal.id),
      cards: quest.cards.filter((card) => card.notionId !== notionId),
      memory,
    })
  }

  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[11px] leading-[1.8]">TES QUÊTES</h2>
        <span className="text-[12px] text-ink-soft">
          {quest.goals.length} quête{quest.goals.length > 1 ? 's' : ''}
        </span>
      </div>
      <p className="mt-2 max-w-[54ch] text-[13px] text-ink-soft">
        Écris ce que tu veux devenir et le domaine de vie que ça touche. L’objectif devient une quête : des cartes à écrire, une épreuve à
        passer, un personnage qui change pour de vrai.
      </p>

      {quest.goals.length > 0 && (
        <ul className="mt-4 grid gap-2">
          {quest.goals.map((goal) => {
            const notion = notions.get(goal.id)
            const state = notion?.state ?? 'fog'
            const tile = TILE[state]
            return (
              <li key={goal.id} className="border-2 border-[#10201f] bg-white p-3 shadow-[2px_2px_0_rgb(16_32_31/0.12)]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14.5px] leading-[1.3] font-semibold">{goal.title}</p>
                    {goal.identity && <p className="mt-0.5 text-[12.5px] text-ink-soft">Devenir : {goal.identity}</p>}
                  </div>
                  <IconButton label={`Retirer la quête « ${goal.title} »`} size="sm" onClick={() => remove(goal)}>
                    <Trash2 />
                  </IconButton>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-ink-soft">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 border border-[#10201f]" style={{ backgroundColor: domainOf(goal.domainId).color }} aria-hidden />
                    <span className="sr-only">Domaine de « {goal.title} »</span>
                    <select
                      value={goal.domainId}
                      onChange={(e) => move(goal, e.target.value as LifeDomainId)}
                      className="h-8 rounded-[2px] border-2 border-[#10201f] bg-white px-1.5 text-[11.5px] text-ink"
                    >
                      {LIFE_DOMAINS.map((domain) => (
                        <option key={domain.id} value={domain.id}>
                          {domain.name}
                        </option>
                      ))}
                    </select>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 border border-[#10201f]" style={{ backgroundColor: tile.bg }} aria-hidden />
                    {QUEST_STATE[state]}
                  </span>
                  <span>
                    {notion?.cards.length ?? 0} carte{(notion?.cards.length ?? 0) > 1 ? 's' : ''}
                  </span>
                  <Link
                    href={`/epreuve/${encodeURIComponent(goalNotionId(goal.id))}`}
                    className="ml-auto inline-flex min-h-9 items-center gap-1 font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
                  >
                    Ouvrir la quête
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <form
        className="mt-4 grid gap-3 border-t-2 border-line pt-4"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <Field label="Ton objectif">
          <Input
            value={title}
            maxLength={90}
            placeholder="Tenir 20 minutes de conversation en espagnol"
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <Field label="Ce que ça fait de toi">
          <Input
            value={identity}
            maxLength={90}
            placeholder="Quelqu’un qui ose parler, même mal"
            onChange={(e) => setIdentity(e.target.value)}
          />
        </Field>
        <FieldGroup label="Domaine de vie" hint={domainOf(domainId).purpose}>
          <Segmented
            value={domainId}
            options={LIFE_DOMAINS.map((domain) => domain.id)}
            onChange={setDomainId}
            format={(id) => domainOf(id).name}
            name="Domaine de vie"
            size="sm"
          />
        </FieldGroup>
        <div>
          <Button type="submit" variant="secondary" size="sm" disabled={!title.trim()}>
            <Plus />
            Forger la quête
          </Button>
        </div>
      </form>
    </section>
  )
}

function ZoneCard({ zone }: { zone: Zone }) {
  const [open, setOpen] = useState(false)
  const lit = zone.notions.filter((notion) => notion.state !== 'fog').length
  const shown = open ? zone.notions : zone.notions.slice(0, 6)
  const hidden = Math.max(0, zone.notions.length - 6)
  const share = zone.notions.length ? lit / zone.notions.length : 0
  const segments = Math.round(share * 10)
  const Icon = zone.icon ? subjectIcons[zone.icon as keyof typeof subjectIcons] : Compass
  const tint = zone.color ?? '#94a3a2'

  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-4 text-ink shadow-card">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center border-2 border-[#10201f]" style={{ backgroundColor: tint }}>
            <Icon className="size-4" style={{ color: inkFor(tint) }} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[16px] font-semibold">{zone.name}</h2>
            <p className="text-[12.5px] text-ink-soft">
              {zone.origin === 'domain' ? domainOf(zone.id).purpose : 'ce que le planning a laissé'}
            </p>
            <p className="text-[11.5px] text-ink-soft">
              {zone.origin === 'domain'
                ? `${zone.notions.length} quête${zone.notions.length > 1 ? 's' : ''} · ${lit} éclairée${lit > 1 ? 's' : ''}`
                : `${lit} / ${zone.notions.length} éclairées`}
              {zone.notions.length > lit ? ` · ${zone.notions.length - lit} dans le brouillard` : ''}
            </p>
          </div>
        </div>
        <span className="font-display text-[11px] text-teal-900">{Math.round(share * 100)}%</span>
      </div>

      <div className="mt-3 flex gap-1" aria-hidden>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="h-2 flex-1 border border-[#10201f]/25" style={{ backgroundColor: i < segments ? '#ffd166' : '#ded7c3' }} />
        ))}
      </div>

      <ul className="mt-4 grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4">
        {shown.map((notion) => (
          <li key={notion.id}>
            <NotionTile notion={notion} />
          </li>
        ))}
      </ul>

      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="mt-3 inline-flex min-h-10 items-center text-[12px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
        >
          {open ? 'Replier les notions' : `Voir les ${hidden} autre${hidden > 1 ? 's' : ''} notion${hidden > 1 ? 's' : ''}`}
        </button>
      )}
    </section>
  )
}

function NotionTile({ notion }: { notion: Notion }) {
  const tile = TILE[notion.state]
  const cards = notion.cards.length
  return (
    <Link
      href={`/epreuve/${encodeURIComponent(notion.id)}`}
      aria-label={`Épreuve : ${notion.title}`}
      className="group flex flex-col items-center gap-1.5 text-center"
    >
      <span
        className="grid size-[86px] place-items-center border-2 border-[#10201f] shadow-[2px_2px_0_rgb(16_32_31/0.28)] transition-shadow group-hover:shadow-[4px_4px_0_rgb(16_32_31/0.38)] group-focus-visible:shadow-[4px_4px_0_rgb(16_32_31/0.38)]"
        style={{ backgroundColor: tile.bg, color: tile.ink }}
      >
        {tile.icon}
      </span>
      <p className="line-clamp-2 text-[12.5px] leading-[1.25] font-medium" title={notion.title}>
        {notion.title}
      </p>
      <p className="text-[10px] tracking-[0.08em] text-ink-soft uppercase">
        {tile.label}
        {cards > 0 ? ` · ${cards} carte${cards > 1 ? 's' : ''}` : ''}
      </p>
    </Link>
  )
}

function CharacterCard({ attributes, sum, level }: { attributes: Attributes; sum: number; level: number }) {
  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-4 text-ink shadow-card">
      <h2 className="font-display text-[11px] leading-[1.8]">TON PERSONNAGE</h2>
      <p className="mt-1 text-[12.5px] text-ink-soft">
        Niv. {level} · {sum} / 500 points
      </p>

      <ul className="mt-4 grid gap-3.5">
        {ATTRIBUTES.map((attr) => {
          const value = attributes[attr.key]
          const filled = Math.round(value / 10)
          return (
            <li key={attr.key}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13.5px] font-semibold">{attr.name}</span>
                <span className="font-display text-[10px] text-teal-900">{value}</span>
              </div>
              <div className="mt-1.5 flex gap-1" aria-hidden>
                {Array.from({ length: 10 }, (_, i) => (
                  <span key={i} className={cx('h-1.5 flex-1 border border-[#10201f]/25', i < filled ? 'bg-teal-700' : 'bg-line')} />
                ))}
              </div>
              <p className="mt-1 text-[11.5px] text-ink-soft">{attr.note}</p>
            </li>
          )
        })}
      </ul>

      <p className="mt-4 border-t-2 border-line pt-3 text-[12px] text-ink-soft">
        Discipline et Audace ne descendent jamais. L’Audace se gagne en attaquant le brouillard.
      </p>
      <Link
        href="/personnage"
        className="mt-3 inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
      >
        Fiche et titres
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  )
}

function TrialNote({ plays, cards }: { plays: number; cards: number }) {
  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-4 text-ink shadow-card">
      <h2 className="font-display text-[11px] leading-[1.8]">L’ÉPREUVE</h2>
      <p className="mt-2 text-[13px] text-ink-soft">
        Une quête s’ouvre. Écris ses cartes, réponds de mémoire : chaque épreuve fait avancer l’objectif et rapporte de vrais points.
      </p>
      <ul className="mt-3 grid gap-1.5 text-[12.5px] text-ink-soft">
        <li>· Trois cartes sur cinq font avancer la quête.</li>
        <li>· Un échec la rendort sans effacer la constance.</li>
        <li>· Rien ne s’écrit avant la dernière réponse.</li>
      </ul>
      <p className="mt-3 border-t-2 border-line pt-3 text-[12px] text-ink-soft">
        {plays > 0 ? `${plays} épreuve${plays > 1 ? 's' : ''} jouée${plays > 1 ? 's' : ''} · ${cards} carte${cards > 1 ? 's' : ''} écrite${cards > 1 ? 's' : ''}.` : 'Aucune épreuve encore jouée.'}
      </p>
      <Link href="/planning" className="mt-3 inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4">
        Ouvrir le planning
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  )
}
