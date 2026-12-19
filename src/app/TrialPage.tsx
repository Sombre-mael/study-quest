import { ArrowLeft, CalendarDays, Check, Circle, Cloud, Compass, EyeOff, Layers, Lock, Plus, Repeat, Sparkles, Target, Trash2, User, X, type LucideIcon } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'

import { Button } from '../components/Button'
import { Field, Input } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { PixelBurst } from '../components/PixelBurst'
import { Tag, TagItem, TagList } from '../components/Tag'
import { subjectIcons, type Item, type LogEntry } from '../data'
import { ATTRIBUTES } from '../lib/attributes'
import { cx } from '../lib/cx'
import { addDays, dayRange, fromISO, longDayLabel, type ISODate } from '../lib/dates'
import {
  ALL_WEEKDAYS,
  applyPlay,
  makeCard,
  makeRitual,
  makeStep,
  minutesForRun,
  pickRunCards,
  PLAYERS_PER_RUN,
  ritualFrequencyLabel,
  ritualPlanned,
  ritualStreak,
  stepProgress,
  toggleRitualDay,
  WEEKDAYS,
  type Card,
  type Goal,
  type GoalStep,
  type Ritual,
  type PlayOutcome,
  type Quest,
} from '../lib/quest'
import { Link, navigate } from '../lib/router'
import { playSound } from '../lib/sound'
import { inkFor } from '../lib/subjects'
import { deriveWorld, type Notion, type NotionState, type World, type Zone } from '../lib/world'
import { PageShell } from './PageShell'

// Phase 3: the épreuve. The only screen that writes acts. Cards are written
// here, a run is at most five of them, and nothing is saved until the last
// answer: quitting halfway costs nothing.

const STATE_LABEL: Record<NotionState, string> = { fog: 'Brouillard', seen: 'Reconnaissance', mastered: 'Maîtrise' }

type Stage =
  | { kind: 'prep' }
  | { kind: 'quiz'; cards: Card[]; index: number; revealed: boolean; picks: boolean[] }
  | { kind: 'result'; outcome: PlayOutcome; before: World; after: World }

const fr = (n: number) => String(n).replace('.', ',')

export function TrialPage({ notionId, items, log, quest, today, onSaveQuest }: {
  notionId: string
  items: Item[]
  log: LogEntry[]
  quest: Quest
  today: string
  onSaveQuest: (quest: Quest) => void
}) {
  const world = useMemo(() => deriveWorld({ items, log, quest }, today), [items, log, quest, today])
  const notion = useMemo(() => world.zones.flatMap((zone) => zone.notions).find((n) => n.id === notionId), [world, notionId])
  const zone = notion ? world.zones.find((z) => z.id === notion.zoneId) : undefined
  const goal = notion?.goalId ? quest.goals.find((g) => g.id === notion.goalId) : undefined
  // The next échéance planned for this quest: the planner writes its date on
  // the échéance itself, so the quest can show it here.
  const deadline = useMemo(() => {
    if (!goal) return undefined
    return items
      .filter((it) => it.kind === 'test' && it.goalId === goal.id && it.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))[0]?.date as ISODate | undefined
  }, [goal, items, today])
  const [stage, setStage] = useState<Stage>({ kind: 'prep' })
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [stepTitle, setStepTitle] = useState('')
  const [ritualTitle, setRitualTitle] = useState('')
  const [ritualWeekdays, setRitualWeekdays] = useState<number[]>(ALL_WEEKDAYS)

  if (!notion || !zone) {
    return (
      <PageShell>
        <section className="on-light mt-6 border-2 border-[#10201f] bg-card p-6 text-ink shadow-card">
          <h1 className="font-display text-[13px] leading-[1.6]">CETTE QUÊTE N’EST PLUS DANS LE MONDE</h1>
          <p className="mt-3 max-w-[46ch] text-[15px] text-ink-soft">
            L’objectif a peut-être été retiré, ou sa séance renommée. Le monde se recalcule à chaque ouverture.
          </p>
          <Button className="mt-4" onClick={() => navigate('/')}>
            Retour aux objectifs
          </Button>
        </section>
      </PageShell>
    )
  }

  const start = () => {
    const played = quest.plays.filter((play) => play.notionId === notion.id).length
    const cards = pickRunCards(notion.cards, played)
    if (!cards.length) return
    setStage({ kind: 'quiz', cards, index: 0, revealed: false, picks: [] })
  }

  const answerCard = (known: boolean) => {
    if (stage.kind !== 'quiz') return
    playSound(known ? 'right' : 'wrong')
    const picks = [...stage.picks, known]
    if (stage.index + 1 < stage.cards.length) {
      setStage({ ...stage, index: stage.index + 1, revealed: false, picks })
      return
    }
    const outcome = applyPlay(quest, notion, { correct: picks.filter(Boolean).length, total: stage.cards.length }, today)
    const after = deriveWorld({ items, log, quest: outcome.quest }, today)
    onSaveQuest(outcome.quest)
    setStage({ kind: 'result', outcome, before: world, after })
  }

  const addCard = () => {
    const q = question.trim()
    const a = answer.trim()
    if (!q || !a) return
    const card = makeCard({ notionId: notion.id, title: notion.title, question: q, answer: a, date: today })
    onSaveQuest({ ...quest, cards: [...quest.cards, card] })
    setQuestion('')
    setAnswer('')
  }

  const removeCard = (id: string) => onSaveQuest({ ...quest, cards: quest.cards.filter((card) => card.id !== id) })

  // A palier ticked is an act: it moves the quest without asking a question.
  const saveSteps = (goalId: string, steps: GoalStep[]) =>
    onSaveQuest({ ...quest, goals: quest.goals.map((it) => (it.id === goalId ? { ...it, steps } : it)) })

  const addStep = () => {
    if (!goal) return
    const clean = stepTitle.trim()
    if (!clean) return
    saveSteps(goal.id, [...goal.steps, makeStep(clean)])
    setStepTitle('')
  }

  // The ritual is one gesture repeated every day: saving it replaces it as a
  // whole, days included, so two ticks never fight over the same list.
  const saveRitual = (goalId: string, ritual: Ritual | null) =>
    onSaveQuest({ ...quest, goals: quest.goals.map((it) => (it.id === goalId ? { ...it, ritual } : it)) })

  if (stage.kind === 'quiz') {
    return <Quiz notion={notion} zone={zone} stage={stage} onReveal={() => setStage({ ...stage, revealed: true })} onAnswer={answerCard} />
  }

  if (stage.kind === 'result') {
    return (
      <Result
        stage={stage}
        notion={notion}
        zone={zone}
        goal={goal}
        onReplay={() => setStage({ kind: 'prep' })}
      />
    )
  }

  const runSize = Math.min(notion.cards.length, PLAYERS_PER_RUN)

  return (
    <PageShell>
      <TrialHeader notion={notion} zone={zone} goal={goal} today={today} deadline={deadline} />

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-5">
        {goal && (
          <RitualCard
            goal={goal}
            today={today}
            title={ritualTitle}
            onTitle={setRitualTitle}
            weekdays={ritualWeekdays}
            onWeekdays={setRitualWeekdays}
            onChange={saveRitual}
          />
        )}

        <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[11px] leading-[1.8]">Les cartes</h2>
            <span className="text-[12px] text-ink-soft">{notion.cards.length} carte{notion.cards.length > 1 ? 's' : ''}</span>
          </div>
          {notion.cards.length === 0 ? (
            <div className="mt-4">
              <Tag icon={Lock} tone="quiet">
                aucune carte
              </Tag>
            </div>
          ) : (
            <ul className="mt-4 grid gap-2">
              {notion.cards.map((card) => (
                <li key={card.id} className="border-2 border-[#10201f]/20 bg-white p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold">{card.question}</p>
                      <p className="mt-1 text-[13px] text-ink-soft">{card.answer}</p>
                    </div>
                    <IconButton label={`Supprimer la carte « ${card.question} »`} size="sm" onClick={() => removeCard(card.id)}>
                      <Trash2 />
                    </IconButton>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form
            className="mt-5 grid gap-3 border-t-2 border-line pt-4"
            onSubmit={(e) => {
              e.preventDefault()
              addCard()
            }}
          >
            <Field label="Question">
              <Input
                value={question}
                maxLength={160}
                placeholder="Quelle est la première chose à savoir ?"
                onChange={(e) => setQuestion(e.target.value)}
              />
            </Field>
            <Field label="Réponse">
              <Input
                value={answer}
                maxLength={220}
                placeholder="Ce que je dois pouvoir expliquer sans regarder."
                onChange={(e) => setAnswer(e.target.value)}
              />
            </Field>
            <div>
              <Button type="submit" variant="secondary" size="sm" disabled={!question.trim() || !answer.trim()}>
                Ajouter la carte
              </Button>
            </div>
          </form>
        </section>

        {goal && (
          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <Steps goal={goal} today={today} onChange={saveSteps} />
            <form
              className="mt-4 flex flex-col gap-2 border-t-2 border-line pt-4 sm:flex-row sm:items-end"
              onSubmit={(e) => {
                e.preventDefault()
                addStep()
              }}
            >
              <div className="min-w-0 flex-1">
                <Field label="Nouveau palier">
                  <Input
                    value={stepTitle}
                    maxLength={90}
                    placeholder="Courir 5 km sans m’arrêter"
                    onChange={(e) => setStepTitle(e.target.value)}
                  />
                </Field>
              </div>
              <Button type="submit" variant="secondary" size="sm" disabled={!stepTitle.trim()}>
                <Plus className="size-4" aria-hidden />
                Ajouter
              </Button>
            </form>
          </section>
        )}
        </div>

        <aside className="grid gap-5">
          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <h2 className="font-display text-[11px] leading-[1.8]">Lancer l’épreuve</h2>
            <p className="mt-2 text-[13px] text-ink-soft">
              {runSize === 0
                ? 'Il faut au moins une carte.'
                : `${runSize} carte${runSize > 1 ? 's' : ''} · environ ${minutesForRun(runSize)} min`}
            </p>
            <Button className="mt-4 w-full" onClick={start} disabled={runSize === 0}>
              Commencer
            </Button>
            <ul className="mt-4 grid gap-1.5 border-t-2 border-line pt-3">
              <RuleRow icon={Layers}>5 cartes au plus</RuleRow>
              <RuleRow icon={Target}>3 sur 5 : la quête avance</RuleRow>
              <RuleRow icon={Sparkles}>maîtrise : un autre jour</RuleRow>
              <RuleRow icon={Cloud}>échec : elle se rendort</RuleRow>
              <RuleRow icon={Lock}>rien avant la fin</RuleRow>
            </ul>
          </section>

          <section className="on-light border-2 border-[#10201f] bg-[#fff4e5] p-5 text-ink shadow-card">
            <h2 className="text-[12px] font-semibold tracking-[0.08em] text-[#c2410c] uppercase">L’état de la quête</h2>
            <p className="mt-2 font-display text-[11px] text-[#c2410c]">{STATE_LABEL[notion.state]}</p>
            {/* Practising and holding stay apart: the act is a tag, the
                interval another. */}
            <TagList className="mt-3">
              <TagItem>
                <Tag icon={Repeat} tone="quiet">
                  intervalle {fr(Math.max(1, notion.interval))} j
                </Tag>
              </TagItem>
              {notion.due && (
                <TagItem>
                  <Tag icon={CalendarDays} tone="quiet">
                    revoir le {longDayLabel(notion.due)}
                  </Tag>
                </TagItem>
              )}
              <TagItem>
                <Tag icon={notion.practicedOn ? Check : Circle} tone={notion.practicedOn === today ? 'gold' : 'quiet'}>
                  {notion.practicedOn === today
                    ? 'pratiqué aujourd’hui'
                    : notion.practicedOn
                      ? `pratiqué le ${longDayLabel(notion.practicedOn)}`
                      : 'pas encore pratiqué'}
                </Tag>
              </TagItem>
            </TagList>
          </section>
        </aside>
      </div>
    </PageShell>
  )
}

/** One rule of the épreuve: a pictogram and three words, never a sentence. */
function RuleRow({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-[12.5px] text-ink-soft">
      <span className="grid size-6 shrink-0 place-items-center border-2 border-[#10201f]/25 bg-white text-teal-900">
        <Icon className="size-3.5" aria-hidden />
      </span>
      {children}
    </li>
  )
}

/** The days of the week, Monday first. The last chosen day cannot be removed. */
function WeekdayPicker({ value, onChange, name }: { value: number[]; onChange: (days: number[]) => void; name: string }) {
  return (
    <div role="group" aria-label={name} className="flex flex-wrap items-center gap-1.5">
      {WEEKDAYS.map((day) => {
        const on = value.includes(day.n)
        return (
          <button
            key={day.n}
            type="button"
            aria-pressed={on}
            aria-label={`${day.long}${on ? ', choisi' : ''}`}
            title={day.long}
            onClick={() => {
              const next = on ? value.filter((n) => n !== day.n) : [...value, day.n]
              if (next.length === 0) return
              onChange(WEEKDAYS.map((d) => d.n).filter((n) => next.includes(n)))
            }}
            className={cx(
              'grid size-9 place-items-center border-2 border-[#10201f] font-display text-[10px]',
              on ? 'bg-[#ffd166] text-[#10201f]' : 'bg-white text-ink-soft',
            )}
          >
            {day.short}
          </button>
        )
      })}
      {value.length < 7 && (
        <button
          type="button"
          onClick={() => onChange(ALL_WEEKDAYS)}
          className="min-h-9 border-2 border-[#10201f]/30 bg-white px-2 text-[11.5px] text-ink-soft hover:bg-[#fff8e6]"
        >
          Chaque jour
        </button>
      )}
    </div>
  )
}

/**
 * A daily gesture with no end date: one tick per day, and the run of days is
 * read from those ticks. The strip accepts a past day, so a forgotten evening
 * can be written the next morning without pretending it never happened.
 */
function RitualCard({
  goal,
  today,
  title,
  onTitle,
  weekdays,
  onWeekdays,
  onChange,
}: {
  goal: Goal
  today: string
  title: string
  onTitle: (value: string) => void
  weekdays: number[]
  onWeekdays: (value: number[]) => void
  onChange: (goalId: string, ritual: Ritual | null) => void
}) {
  const ritual = goal.ritual
  const streak = ritualStreak(ritual, today)
  const doneToday = !!ritual?.days.includes(today)
  const plannedToday = ritualPlanned(ritual, today)
  const recent = dayRange(addDays(today, -13), today)
  const nextPlanned = (() => {
    if (!ritual) return today
    for (let i = 1; i <= 7; i++) {
      const day = addDays(today, i)
      if (ritual.weekdays.includes(fromISO(day).getDay())) return day
    }
    return today
  })()

  const start = () => {
    const clean = title.trim()
    if (!clean) return
    onChange(goal.id, makeRitual(clean, today, weekdays))
    onTitle('')
    onWeekdays(ALL_WEEKDAYS)
  }

  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[11px] leading-[1.8]">Le rituel du jour</h2>
        {ritual && (
          <span className="text-[12px] text-ink-soft">
            {streak > 0
              ? `${streak} jour${streak > 1 ? 's' : ''} coché${streak > 1 ? 's' : ''} de suite`
              : ritual.days.length > 0
                ? 'à reprendre'
                : 'pas encore commencé'}
          </span>
        )}
      </div>

      {!ritual ? (
        <>
          <p className="mt-2 max-w-[52ch] text-[13px] leading-[1.45] text-ink-soft">
            Un geste à répéter chaque jour, sans date de fin. Coche-le le soir : tu vois tes jours cochés.
          </p>
          <form
            className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault()
              start()
            }}
          >
            <div className="min-w-0 flex-1">
              <Field label="Le geste du jour">
                <Input
                  value={title}
                  maxLength={90}
                  placeholder="Dix minutes de lecture"
                  onChange={(e) => onTitle(e.target.value)}
                />
              </Field>
            </div>
            <Button type="submit" variant="secondary" size="sm" disabled={!title.trim()}>
              <Plus className="size-4" aria-hidden />
              Commencer
            </Button>
          </form>
          <p className="mt-3 text-[11px] font-semibold tracking-[0.08em] text-ink-soft uppercase">Quels jours ?</p>
          <div className="mt-1.5">
            <WeekdayPicker value={weekdays} onChange={onWeekdays} name="Jours du rituel" />
          </div>
        </>
      ) : (
        <>
          <p className="mt-2 text-[14.5px] leading-[1.3] font-semibold">{ritual.title}</p>
          <p className="mt-0.5 text-[12.5px] text-ink-soft">
            {ritualFrequencyLabel(ritual)} · {ritual.days.length} jour{ritual.days.length > 1 ? 's' : ''} en tout
            {ritual.since ? ` · depuis le ${longDayLabel(ritual.since)}` : ''}
          </p>

          {plannedToday ? (
            <button
              type="button"
              role="checkbox"
              aria-checked={doneToday}
              aria-label={doneToday ? 'Décocher aujourd’hui' : 'Cocher aujourd’hui'}
              onClick={() => onChange(goal.id, toggleRitualDay(goal, today).ritual)}
              className="mt-3 inline-flex min-h-10 items-center gap-2 border-2 border-[#10201f] px-3 text-[13px] font-semibold shadow-[2px_2px_0_rgb(16_32_31/0.18)]"
              style={{ backgroundColor: doneToday ? '#ffd166' : '#fff' }}
            >
              <span className="grid size-5 place-items-center border-2 border-[#10201f] bg-white">
                {doneToday && <Check className="size-3.5" aria-hidden />}
              </span>
              {doneToday ? 'Fait aujourd’hui' : 'Marquer fait aujourd’hui'}
            </button>
          ) : (
            <p className="mt-3 border-2 border-dashed border-[#10201f]/30 bg-white px-3 py-2 text-[12.5px] text-ink-soft">
              Repos aujourd’hui. Prochain jour : {longDayLabel(nextPlanned)}.
            </p>
          )}

          <ol className="mt-4 flex gap-1" aria-label="Les quatorze derniers jours du rituel">
            {recent.map((day) => {
              const done = ritual.days.includes(day)
              return (
                <li key={day} className="flex-1">
                  <button
                    type="button"
                    aria-pressed={done}
                    aria-label={`${longDayLabel(day)} : ${done ? 'fait' : ritual.weekdays.includes(fromISO(day).getDay()) ? 'non fait' : 'jour de repos'}`}
                    onClick={() => onChange(goal.id, toggleRitualDay(goal, day).ritual)}
                    className={cx(
                      'grid h-9 w-full place-items-center border-2 border-[#10201f] font-display text-[9px]',
                      done ? 'bg-[#ffd166] text-[#10201f]' : ritual.weekdays.includes(fromISO(day).getDay()) ? 'bg-white text-ink-soft' : 'bg-[#e6e0d0] text-ink-soft/60',
                      day === today && 'shadow-[0_0_0_2px_rgb(16_32_31/0.25)]',
                    )}
                  >
                    {Number(day.slice(-2))}
                  </button>
                </li>
              )
            })}
          </ol>
          <p className="mt-1 flex justify-between text-[10.5px] text-ink-soft">
            <span>il y a deux semaines</span>
            <span>aujourd’hui</span>
          </p>

          <details className="mt-3 border-t-2 border-line pt-2">
            <summary className="cursor-pointer text-[12px] text-ink-soft">Changer les jours</summary>
            <div className="mt-2">
              <WeekdayPicker
                value={ritual.weekdays}
                onChange={(days) => onChange(goal.id, { ...ritual, weekdays: days })}
                name="Jours du rituel"
              />
            </div>
          </details>

          <details className="mt-2 border-t-2 border-line pt-2">
            <summary className="cursor-pointer text-[12px] text-ink-soft">Renommer le rituel</summary>
            <form
              className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end"
              onSubmit={(e) => {
                e.preventDefault()
                const clean = String(new FormData(e.currentTarget).get('nom') ?? '').trim()
                if (!clean) return
                onChange(goal.id, { ...ritual, title: clean })
                e.currentTarget.closest('details')?.removeAttribute('open')
              }}
            >
              <div className="min-w-0 flex-1">
                <Field label="Nom du rituel">
                  <Input name="nom" defaultValue={ritual.title} maxLength={90} />
                </Field>
              </div>
              <Button type="submit" variant="secondary" size="sm">
                Enregistrer
              </Button>
            </form>
            <p className="mt-1 text-[11.5px] text-ink-soft">Les jours déjà cochés restent en place.</p>
          </details>

          <details className="mt-2 border-t-2 border-line pt-2">
            <summary className="cursor-pointer text-[12px] text-ink-soft">Arrêter ce rituel</summary>
            <p className="mt-1 text-[12.5px] leading-[1.4] text-ink-soft">Les jours déjà cochés seront perdus.</p>
            <Button variant="ghost" size="sm" className="mt-1" onClick={() => onChange(goal.id, null)}>
              Oui, arrêter
            </Button>
          </details>
        </>
      )}
    </section>
  )
}

/** The paliers of a quest: the part that is not a question. */
function Steps({ goal, today, onChange }: { goal: Goal; today: string; onChange: (goalId: string, steps: GoalStep[]) => void }) {
  const progress = stepProgress(goal)
  const [burst, setBurst] = useState<{ x: number; y: number; key: number } | null>(null)

  // Ticking a palier rewards like ticking a session: a short buzz and a
  // shower of pixels over the box. Un-ticking says nothing, as everywhere else.
  const toggle = (step: GoalStep, r: DOMRect) => {
    if (!step.doneAt) {
      navigator.vibrate?.(12)
      setBurst({ x: r.left + r.width / 2, y: r.top + r.height / 2, key: Date.now() })
    }
    onChange(
      goal.id,
      goal.steps.map((it) => (it.id === step.id ? { ...it, doneAt: step.doneAt ? null : today } : it)),
    )
  }

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[11px] leading-[1.8]">Les paliers</h2>
        <span className="text-[12px] text-ink-soft">
          {progress.total > 0 ? `${progress.done} / ${progress.total} faits` : 'aucun palier'}
        </span>
      </div>
            {goal.steps.length === 0 ? (
        <div className="mt-3">
          <Tag icon={Layers} tone="quiet">
            aucun palier
          </Tag>
        </div>
      ) : (
        <ul className="mt-4 grid gap-2">
          {goal.steps.map((step) => {
            const done = step.doneAt !== null
            return (
              <li key={step.id} className="flex items-center gap-2 border-2 border-[#10201f]/20 bg-white p-2.5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  aria-label={done ? `Décocher « ${step.title} »` : `Cocher « ${step.title} »`}
                  onClick={(e) => toggle(step, e.currentTarget.getBoundingClientRect())}
                  className="grid size-6 shrink-0 place-items-center border-2 border-[#10201f]"
                  style={{ backgroundColor: done ? '#ffd166' : '#fff' }}
                >
                  {done && <Check className="size-4" aria-hidden />}
                </button>
                <span className={cx('min-w-0 flex-1 text-[13.5px]', done && 'text-ink-soft line-through')}>{step.title}</span>
                {done && step.doneAt && <span className="shrink-0 text-[11.5px] text-ink-soft">{longDayLabel(step.doneAt)}</span>}
                <IconButton
                  label={`Supprimer le palier « ${step.title} »`}
                  size="sm"
                  onClick={() => onChange(goal.id, goal.steps.filter((it) => it.id !== step.id))}
                >
                  <Trash2 />
                </IconButton>
              </li>
            )
          })}
        </ul>
      )}

      {progress.total > 0 && progress.done === progress.total && (
        <div className="mt-3 border-t-2 border-line pt-3">
          <Tag icon={Check} tone="gold">
            tous les paliers faits
          </Tag>
        </div>
      )}
      {burst && <PixelBurst key={burst.key} x={burst.x} y={burst.y} onDone={() => setBurst(null)} />}
    </>
  )
}

function TrialHeader({
  notion,
  zone,
  goal,
  today,
  deadline,
}: {
  notion: Notion
  zone: Zone
  goal?: Goal
  today: string
  /** The next échéance this quest serves, from the planner. */
  deadline?: ISODate
}) {
  const tint = zone.color ?? '#94a3a2'
  const Icon = zone.icon ? subjectIcons[zone.icon as keyof typeof subjectIcons] : Compass
  return (
    <header className="pt-6">
      <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-white/85 hover:text-white">
        <ArrowLeft className="size-4" aria-hidden />
        Tes objectifs
      </Link>
      <div className="mt-3 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center border-2 border-[#10201f]" style={{ backgroundColor: tint }}>
          <Icon className="size-4" style={{ color: inkFor(tint) }} aria-hidden />
        </span>
        <p className="text-[12px] font-semibold tracking-[0.18em] text-[#ffd166] uppercase">Épreuve · {zone.name}</p>
      </div>
      <h1 className="mt-2 font-display text-[clamp(18px,5vw,26px)] leading-[1.35] text-white">{notion.title}</h1>
      {goal?.identity && <p className="mt-1 text-[13.5px] text-white/80">Devenir : {goal.identity}</p>}
      {deadline && (
        <p className="mt-1.5 inline-flex items-center gap-1.5 border-2 border-[#ffd166]/60 bg-[#ffd166]/12 px-2 py-1 text-[12.5px] font-semibold text-white">
          <CalendarDays className="size-3.5" aria-hidden />
          Échéance le {longDayLabel(deadline)}
        </p>
      )}
      {(goal?.nextStep?.text || goal?.nextAction) && (
        <p className="mt-2 inline-flex flex-wrap items-baseline gap-2 border-2 border-[#ffd166]/60 bg-[#ffd166]/12 px-2.5 py-1.5 text-[13.5px] text-white">
          <span className="font-display text-[9px] tracking-[0.1em] text-[#ffd166] uppercase">Prochaine action</span>
          {goal.nextStep?.text || goal.nextAction}
        </p>
      )}
      <p className="mt-2 text-[14px] text-white/85">
        {STATE_LABEL[notion.state]} · {notion.acts} acte{notion.acts > 1 ? 's' : ''} · {notion.cards.length} carte
        {notion.cards.length > 1 ? 's' : ''}
      </p>
      {notion.practicedOn === today && (
        <p className="mt-2 inline-flex items-center border-2 border-[#ffd166]/60 px-2 py-0.5 font-display text-[9px] tracking-[0.1em] text-[#ffd166] uppercase">
          Pratiqué aujourd’hui
        </p>
      )}
    </header>
  )
}

function Quiz({ notion, zone, stage, onReveal, onAnswer }: {
  notion: Notion
  zone: Zone
  stage: Extract<Stage, { kind: 'quiz' }>
  onReveal: () => void
  onAnswer: (known: boolean) => void
}) {
  const card = stage.cards[stage.index]
  if (!card) return null
  const tint = zone.color ?? '#94a3a2'

  return (
    <PageShell>
      <div className="mx-auto mt-6 w-full max-w-[680px]">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] font-semibold tracking-[0.18em] text-[#ffd166] uppercase">
            Carte {stage.index + 1} / {stage.cards.length}
          </p>
          <Link href="/" className="inline-flex min-h-10 items-center text-[13px] text-white/85 underline underline-offset-4 hover:text-white">
            Quitter
          </Link>
        </div>

        <div className="mt-1 flex gap-1" aria-hidden>
          {Array.from({ length: stage.cards.length }, (_, i) => (
            <span key={i} className="h-2 flex-1 border border-[#10201f]/40" style={{ backgroundColor: i <= stage.index ? '#ffd166' : 'rgb(255 255 255 / 0.2)' }} />
          ))}
        </div>

        <p className="mt-3 flex items-center gap-2 text-[12.5px] text-white/80">
          <span className="size-2 border border-[#10201f]" style={{ backgroundColor: tint }} aria-hidden />
          {notion.title}
        </p>

        <section className="on-light mt-3 border-2 border-[#10201f] bg-card p-6 text-ink shadow-card">
          <p className="text-[12px] font-semibold tracking-[0.08em] text-ink-soft uppercase">Question</p>
          <p className="mt-3 text-[20px] leading-[1.35] font-semibold">{card.question}</p>

          {!stage.revealed ? (
            <Button className="mt-6 w-full sm:w-auto" onClick={onReveal}>
              Voir la réponse
            </Button>
          ) : (
            <div className="mt-6">
              <div className="border-2 border-[#10201f]/25 bg-lavender p-4 text-lavender-ink">
                <p className="text-[12px] font-semibold tracking-[0.08em] uppercase">Réponse</p>
                <p className="mt-2 text-[16px] leading-[1.45]">{card.answer}</p>
              </div>
              <div className="mt-5">
                <Tag icon={EyeOff} tone="soft">
                  sans regarder
                </Tag>
              </div>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <Button onClick={() => onAnswer(true)} className="sm:flex-1">
                  <Check />
                  Je savais
                </Button>
                <Button variant="secondary" onClick={() => onAnswer(false)} className="sm:flex-1">
                  <X />
                  Pas cette fois
                </Button>
              </div>
            </div>
          )}
        </section>

        <div className="mt-4 flex justify-center">
          <Tag icon={Lock} tone="gold">
            rien enregistré avant la fin
          </Tag>
        </div>
      </div>
    </PageShell>
  )
}

function Result({ stage, notion, zone, goal, onReplay }: {
  stage: Extract<Stage, { kind: 'result' }>
  notion: Notion
  zone: Zone
  goal?: Goal
  onReplay: () => void
}) {
  const { outcome, before, after } = stage
  const play = outcome.play
  const target = after.zones.flatMap((z) => z.notions).find((n) => n.id === notion.id)
  const state = target?.state ?? outcome.memory.state
  const mastered = state === 'mastered'
  // A win on a notion already met today is practice: it counts as an act and
  // as minutes, but it cannot push the notion towards mastery.
  const practiced = outcome.practiced && !mastered
  const panel = outcome.won ? (mastered ? '#ffd166' : practiced ? '#eef6f5' : '#eeebfb') : '#fdecec'
  const tint = zone.color ?? '#94a3a2'

  return (
    <PageShell>
      <div className="mx-auto mt-6 w-full max-w-[680px]">
        <section className="on-light border-2 border-[#10201f] p-6 text-ink shadow-card" style={{ backgroundColor: panel }}>
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center border-2 border-[#10201f] bg-white/70">
              {outcome.won ? <Sparkles className="size-5" aria-hidden /> : <Cloud className="size-5" aria-hidden />}
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-[13px] leading-[1.6]">
                {outcome.won
                  ? mastered
                    ? 'LA QUÊTE S’ALLUME'
                    : practiced
                      ? 'PRATIQUÉ AUJOURD’HUI'
                      : 'LA QUÊTE AVANCE'
                  : 'LA QUÊTE SE RENDORT'}
              </h1>
              <p className="mt-1 text-[13px] text-ink-soft">
                {play.correct} / {play.total} cartes tenues · {play.minutes} min
              </p>
            </div>
          </div>

          <p className="mt-4 flex items-center gap-2 text-[14px] font-semibold">
            <span className="size-2.5 border border-[#10201f]" style={{ backgroundColor: tint }} aria-hidden />
            {notion.title}
          </p>
          <TagList className="mt-3">
            <TagItem>
              <Tag icon={Sparkles} tone="gold">
                {STATE_LABEL[state]}
              </Tag>
            </TagItem>
            <TagItem>
              <Tag icon={Repeat} tone="quiet">
                intervalle {fr(outcome.memory.interval)} j
              </Tag>
            </TagItem>
            {practiced && (
              <TagItem>
                <Tag icon={EyeOff} tone="quiet">
                  déjà pratiquée aujourd’hui
                </Tag>
              </TagItem>
            )}
            {!outcome.won && (
              <TagItem>
                <Tag icon={Cloud} tone="quiet">
                  retour au brouillard
                </Tag>
              </TagItem>
            )}
            {target?.due && (
              <TagItem>
                <Tag icon={CalendarDays} tone="quiet">
                  revoir le {longDayLabel(target.due)}
                </Tag>
              </TagItem>
            )}
          </TagList>
          {outcome.won && !mastered && (
            <div className="mt-3 border-t-2 border-[#10201f]/15 pt-2">
              <Tag icon={Sparkles} tone="soft">
                maîtrise : une réussite un autre jour
              </Tag>
            </div>
          )}
        </section>

        {!outcome.won && goal?.identity && (
          <div className="on-light mt-5 border-2 border-[#10201f] bg-[#eeebfb] px-4 py-3 text-ink shadow-[2px_2px_0_rgb(16_32_31/0.12)]">
            <Tag icon={User} tone="quiet">
              devenir
            </Tag>
            <p className="mt-1.5 text-[14px] leading-[1.35] font-semibold">{goal.identity}</p>
          </div>
        )}

        <section className="on-light mt-5 border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
          <h2 className="font-display text-[11px] leading-[1.8]">Ce que l’épreuve a changé</h2>
          <ul className="mt-3 grid gap-2">
            {ATTRIBUTES.map((attr) => {
              const delta = after.attributes[attr.key] - before.attributes[attr.key]
              return (
                <li key={attr.key} className="flex items-baseline justify-between gap-3 text-[14px]">
                  <span>{attr.name}</span>
                  <span
                    className={cx(
                      'font-display text-[11px]',
                      delta > 0 ? 'text-[#166534]' : delta < 0 ? 'text-[#b91c1c]' : 'text-ink-soft',
                    )}
                  >
                    {delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : '±0'}
                  </span>
                </li>
              )
            })}
          </ul>
          {outcome.audace > 0 && (
            <div className="mt-3 border-t-2 border-line pt-3">
              <Tag icon={Sparkles} tone="soft">
                Audace +{outcome.audace}
              </Tag>
            </div>
          )}
          <p className="mt-3 border-t-2 border-line pt-3 font-display text-[10px] leading-[1.8] text-teal-900">
            NIV. {after.level} · {after.sum} / 500
          </p>
        </section>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button onClick={() => navigate('/')} className="sm:flex-1">
            Retour aux objectifs
          </Button>
          <Button variant="secondary" onClick={onReplay} className="sm:flex-1">
            Rejouer
          </Button>
        </div>
      </div>
    </PageShell>
  )
}
