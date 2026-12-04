import { ArrowLeft, Award, Flame, Key, Leaf, Lock, Star, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { Field, Input } from '../components/Field'
import type { Item, LogEntry } from '../data'
import { ATTRIBUTES } from '../lib/attributes'
import { cx } from '../lib/cx'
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

  return (
    <PageShell>
      <header className="pt-6">
        <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-white/85 hover:text-white">
          <ArrowLeft className="size-4" aria-hidden />
          Tes objectifs
        </Link>
        <p className="mt-3 text-[12px] font-semibold tracking-[0.18em] text-[#ffd166] uppercase">Fiche</p>
        <h1 className="mt-2 font-display text-[clamp(22px,6vw,30px)] leading-[1.25] text-white">Ton personnage</h1>
        <p className="mt-2 max-w-[54ch] text-[15px] text-white/85">
          Niv. {world.level} · {world.sum} / 500 points · {world.counts.days} jours travaillés
          {world.firstDay ? ` depuis le ${longDayLabel(world.firstDay)}` : ''}.
        </p>
      </header>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-5">
          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <div className="flex items-center gap-4">
              <span
                className="grid size-16 shrink-0 place-items-center border-2 border-[#10201f] shadow-[3px_3px_0_rgb(16_32_31/0.25)]"
                style={{ backgroundColor: '#ffd166', color: '#10201f' }}
              >
                <EmblemIcon className="size-8" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-[12px] leading-[1.7]">NIV. {world.level}</h2>
                <p className="mt-1 text-[13px] text-ink-soft">
                  {world.sum} / 500 points · {world.counts.goals} quête{world.counts.goals > 1 ? 's' : ''} ouverte
                  {world.counts.goals > 1 ? 's' : ''}
                </p>
              </div>
            </div>

            <div className="mt-4 flex gap-1" aria-hidden>
              {Array.from({ length: 10 }, (_, i) => (
                <span
                  key={i}
                  className="h-2 flex-1 border border-[#10201f]/25"
                  style={{ backgroundColor: i < Math.round(world.progress * 10) ? '#ffd166' : '#ded7c3' }}
                />
              ))}
            </div>
            <p className="mt-2 text-[12px] text-ink-soft">
              {world.level >= 21 ? 'Niveau maximum atteint.' : `Niveau ${world.level + 1} dans ${toNext} points.`} Le niveau est la somme des
              cinq attributs : il raconte un profil, pas une ancienneté.
            </p>

            <ul className="mt-5 grid gap-4 border-t-2 border-line pt-5">
              {ATTRIBUTES.map((attr) => {
                const value = world.attributes[attr.key]
                return (
                  <li key={attr.key}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[14px] font-semibold">{attr.name}</span>
                      <span className="font-display text-[11px] text-teal-900">{value} / 100</span>
                    </div>
                    <div className="mt-1.5 flex gap-1" aria-hidden>
                      {Array.from({ length: 10 }, (_, i) => (
                        <span
                          key={i}
                          className={cx('h-1.5 flex-1 border border-[#10201f]/25', i < Math.round(value / 10) ? 'bg-teal-700' : 'bg-line')}
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-[12px] text-ink-soft">{attr.note}</p>
                  </li>
                )
              })}
            </ul>
            <p className="mt-4 border-t-2 border-line pt-3 text-[12px] text-ink-soft">
              Savoir et Mémoire descendent quand une notion s’efface. Discipline et Audace ne descendent jamais : une pause ne retire rien.
            </p>
          </section>

          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[11px] leading-[1.8]">TITRES</h2>
              <span className="text-[12px] text-ink-soft">
                {unlocked.length} / {TITLES.length}
              </span>
            </div>
            <ul className="mt-4 grid gap-2">
              {TITLES.map((title) => {
                const has = title.test(world)
                return (
                  <li
                    key={title.name}
                    className={cx(
                      'flex items-center gap-3 border-2 px-3 py-2.5',
                      has ? 'border-[#10201f] bg-[#ffd166]/35' : 'border-[#10201f]/20 bg-white/50',
                    )}
                  >
                    <span className={cx('grid size-8 shrink-0 place-items-center border-2 border-[#10201f]', has ? 'bg-[#ffd166]' : 'bg-[#efe7d3]')}>
                      {has ? <Award className="size-4" aria-hidden /> : <Lock className="size-4 text-ink-soft" aria-hidden />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cx('text-[13.5px] font-semibold', !has && 'text-ink/70')}>{title.name}</p>
                      <p className="text-[12px] text-ink-soft">{has ? 'Débloqué' : title.condition}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>

        <aside className="grid gap-5">
          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <h2 className="font-display text-[11px] leading-[1.8]">CE QUE TU VEUX ÊTRE</h2>
            <p className="mt-2 text-[13px] text-ink-soft">
              Trois phrases qui disent la personne que tu cherches à devenir. Les objectifs concrets, eux, se forgent dans le monde : chacun
              rejoint un domaine de vie et y devient une quête.
            </p>
            <div className="mt-4 grid gap-3">
              {ASPIRATIONS.map((label, index) => (
                <AspirationField
                  key={label}
                  label={label}
                  value={quest.aspirations[index] ?? ''}
                  onSave={(text) => saveAspiration(index, text)}
                />
              ))}
            </div>
          </section>

          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <h2 className="font-display text-[11px] leading-[1.8]">APPARENCE</h2>
            <p className="mt-2 text-[13px] text-ink-soft">L’écusson de ta fiche. Il ne change rien d’autre.</p>
            <div role="radiogroup" aria-label="Écusson" className="mt-3 grid grid-cols-4 gap-2">
              {EMBLEM_KEYS.map((key) => {
                const meta = EMBLEM_META[key]
                const Icon = meta.icon
                const on = quest.emblem === key
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={meta.label}
                    title={meta.label}
                    onClick={() => onSaveQuest({ ...quest, emblem: key })}
                    className={cx(
                      'grid h-12 place-items-center border-2 border-[#10201f] shadow-[2px_2px_0_rgb(16_32_31/0.2)] transition-colors',
                      on ? 'bg-[#ffd166]' : 'bg-white hover:bg-[#f3efe2]',
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </button>
                )
              })}
            </div>
          </section>

          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <h2 className="font-display text-[11px] leading-[1.8]">CE QUE TU AS FAIT</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3">
              {[
                { label: 'Objectifs', value: `${world.counts.goals}` },
                { label: 'Maîtrisées', value: `${world.counts.mastered}` },
                { label: 'Cartes', value: `${world.counts.cards}` },
                { label: 'Épreuves', value: `${world.counts.plays}` },
                { label: 'Minutes', value: formatDuration(world.counts.minutes) },
                { label: 'Actes', value: `${world.counts.acts}` },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="text-[11px] tracking-[0.08em] text-ink-soft uppercase">{stat.label}</dt>
                  <dd className="mt-0.5 font-display text-[12px] text-teal-900">{stat.value}</dd>
                </div>
              ))}
            </dl>
            <Link
              href="/"
              className="mt-4 inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
            >
              Retour aux objectifs
            </Link>
          </section>
        </aside>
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
