import { ArrowRight, Award, Flame, Key, Leaf, Lock, Star, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { Field, Input } from '../components/Field'
import type { Item, LogEntry } from '../data'
import { ATTRIBUTES } from '../lib/attributes'
import { longDayLabel } from '../lib/dates'
import { formatDuration } from '../lib/format'
import type { Emblem, Quest } from '../lib/quest'
import { Link } from '../lib/router'
import { deriveWorld, type World } from '../lib/world'
import { PageShell } from './PageShell'

// Phase 2: the character sheet. Everything is derived from real acts; the
// only things stored here are the three aspirations and the emblem.

const EMBLEM_META: Record<Emblem, { label: string; icon: LucideIcon }> = {
  star: { label: 'Étoile', icon: Star },
  flame: { label: 'Flamme', icon: Flame },
  leaf: { label: 'Feuille', icon: Leaf },
  key: { label: 'Clef', icon: Key },
}

const EMBLEM_KEYS = Object.keys(EMBLEM_META) as Emblem[]

const TITLES: Array<{ name: string; condition: string; test: (world: World) => boolean }> = [
  { name: 'Éclaireur', condition: 'Audace ≥ 30', test: (world) => world.attributes.audace >= 30 },
  { name: 'Archiviste', condition: 'Mémoire ≥ 50', test: (world) => world.attributes.memoire >= 50 },
  {
    name: 'Bâtisseur',
    condition: 'Discipline ≥ 50 et niveau ≥ 8',
    test: (world) => world.attributes.discipline >= 50 && world.level >= 8,
  },
  { name: 'Cartographe', condition: '3 domaines éclairés', test: (world) => world.zones.filter((zone) => zone.lit).length >= 3 },
  {
    name: 'Héritier',
    condition: 'Un acte hors de tes objectifs',
    test: (world) => world.acts.some((act) => act.source === 'planner'),
  },
]

const ASPIRATIONS = ['La personne que je veux être', 'Ce que je veux savoir faire', 'Ce que je ne remets plus à demain']

export function CharacterPage({ items, log, quest, today, onSaveQuest }: {
  items: Item[]
  log: LogEntry[]
  quest: Quest
  today: string
  onSaveQuest: (quest: Quest) => void
}) {
  const world = useMemo(() => deriveWorld({ items, log, quest }, today), [items, log, quest, today])
  const emblem = EMBLEM_META[quest.emblem] ?? EMBLEM_META.star
  const EmblemIcon = emblem.icon
  const unlocked = TITLES.filter((title) => title.test(world))
  const toNext = 25 - (world.sum % 25)

  const saveAspiration = (index: number, text: string) => {
    const aspirations = [0, 1, 2].map((i) => (i === index ? text : (quest.aspirations[i] ?? '')))
    onSaveQuest({ ...quest, aspirations })
  }

  const maxLevel = world.level >= 21
  return (
    <PageShell wide>
      <header className="chapter-scene camp-scene">
        <img className="camp-hero" src={import.meta.env.BASE_URL + 'mascot.png'} alt="" />
        <div className="chapter-copy">
          <h1>Mon <em>personnage</em></h1>
          <div className="camp-level">
            <EmblemIcon aria-label={emblem.label} size={25} fill="currentColor" />
            <strong>Niveau {world.level}</strong>
            <span>{world.sum} / 500 points</span>
          </div>
          <div className="quest-meter" aria-hidden>
            <i style={{ width: `${maxLevel ? 100 : world.progress * 100}%` }} />
          </div>
          <p>{maxLevel ? 'Niveau maximum atteint !' : `Encore ${toNext} point${toNext > 1 ? 's' : ''} pour atteindre le niveau ${world.level + 1}.`}</p>
          <Link className="chapter-link" href="/">Retour à mes quêtes <ArrowRight size={17} aria-hidden /></Link>
        </div>
      </header>
      <div className="character-grid">
        <section className="character-panel attributes on-light">
          <h2>Mes attributs</h2>
          <p>Chaque tranche de 25 points te fait gagner un niveau.</p>
          <ul>
            {ATTRIBUTES.map(({ key, name, note }) => {
              const value = world.attributes[key]
              return (
                <li key={key}>
                  <div className="attribute-label">
                    <strong>{name}</strong>
                    <span>{note}</span>
                    <b>{value} / 100</b>
                  </div>
                  <div className="quest-meter" aria-hidden><i style={{ width: `${value}%` }} /></div>
                </li>
              )
            })}
          </ul>
        </section>
        <section className="character-panel identity on-light">
          <h2>Mon emblème</h2>
          <div className="emblems" role="group" aria-label="Mon emblème">
            {EMBLEM_KEYS.map((key) => {
              const { icon: Icon, label } = EMBLEM_META[key]
              return (
                <button
                  type="button"
                  key={key}
                  aria-pressed={emblem === EMBLEM_META[key]}
                  onClick={() => onSaveQuest({ ...quest, emblem: key })}
                >
                  <Icon size={22} aria-hidden />{label}
                </button>
              )
            })}
          </div>
          <h2>Mes aspirations</h2>
          <div className="aspirations">
            {ASPIRATIONS.map((label, index) => (
              <AspirationField key={label} label={label} value={quest.aspirations[index] ?? ''} onSave={(text) => saveAspiration(index, text)} />
            ))}
          </div>
        </section>
        <section className="character-panel titles">
          <h2>Mes titres <small>{unlocked.length} / {TITLES.length}</small></h2>
          <ul>
            {TITLES.map(({ name, condition, test }) => {
              const earned = test(world)
              const Badge = earned ? Award : Lock
              return (
                <li key={name}>
                  <Badge size={18} aria-label={earned ? 'Obtenu' : 'À débloquer'} />
                  <strong>{name}</strong>
                  <span>{condition}</span>
                </li>
              )
            })}
          </ul>
        </section>
        <section className="character-panel milestones">
          <h2>Mon parcours</h2>
          <p>{world.counts.days} jour{world.counts.days > 1 ? 's' : ''} travaillé{world.counts.days > 1 ? 's' : ''}
            {world.firstDay ? ` depuis le ${longDayLabel(world.firstDay)}` : ''}</p>
          <dl>
            {[
              ['Objectifs', world.counts.goals],
              ['Notions maîtrisées', world.counts.mastered],
              ['Cartes', world.counts.cards],
              ['Épreuves', world.counts.plays],
              ['Temps', formatDuration(world.counts.minutes)],
              ['Actes', world.counts.acts],
            ].map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          <Link className="chapter-link" href="/stats">Voir mes progrès <ArrowRight size={17} aria-hidden /></Link>
        </section>
      </div>
    </PageShell>
  )
}

function AspirationField({ label, value, onSave }: { label: string; value: string; onSave: (text: string) => void }) {
  const [text, setText] = useState(value)

  // The save can put an empty slot back; follow it without fighting the typist.
  useEffect(() => setText(value), [value])

  const commit = () => {
    const next = text.trim()
    if (next !== value) onSave(next)
  }

  return (
    <Field label={label}>
      <Input
        value={text}
        maxLength={90}
        placeholder="À toi d’écrire…"
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </Field>
  )
}
