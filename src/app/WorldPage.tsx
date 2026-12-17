import {
  Archive,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Cloud,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Layers,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Share2,
  Sparkles,
  Star,
  Target,
  Timer,
  Trash2,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, FieldGroup, Input, Segmented } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { Tag, TagItem, TagList } from '../components/Tag'
import { subjectIcons, type Item, type LogEntry } from '../data'
import { ATTRIBUTES } from '../lib/attributes'
import { cx } from '../lib/cx'
import { DEFI_DAYS, defiCaseFor, defiComplete, defiNext, defiPlan, defiRecord, defiSolved } from '../lib/defi'
import { longDayLabel } from '../lib/dates'
import { formatDuration } from '../lib/format'
import {
  daysLate,
  DEFAULT_DOMAIN_ID,
  DEFAULT_HOME_BLOCKS,
  domainOf,
  goalNotionId,
  GOAL_STATUS,
  HOME_BLOCKS,
  isOpenGoal,
  LIFE_DOMAINS,
  makeGoal,
  ritualStreak,
  stepProgress,
  withoutGoal,
  type Goal,
  type GoalStatus,
  type HomeBlockId,
  type LifeDomainId,
  type Quest,
} from '../lib/quest'
import { Link } from '../lib/router'
import { shareGoalCard } from '../lib/shareCard'
import { inkFor } from '../lib/subjects'
import { deriveWorld, type Attributes, type Notion, type NotionState, type Zone } from '../lib/world'
import { SceneCard } from './DefiScene'
import { PageShell } from './PageShell'
import { NextStepPanel } from './NextStep'

// The world: the life domains a player actually lives in, with the quests
// their objectives forged. The planner's own history is the ground beneath,
// in one quiet zone, so the map reads like a life and not a timetable.
// Every quest opens its épreuve; nothing here changes the planning screens.

const TILE: Record<NotionState, { bg: string; ink: string; icon: ReactNode; label: string }> = {
  mastered: { bg: '#ffd166', ink: '#10201f', icon: <Sparkles className="size-6" aria-hidden />, label: 'maîtrisée' },
  seen: { bg: '#eeebfb', ink: '#10201f', icon: <Star className="size-6" aria-hidden />, label: 'reconnue' },
  fog: { bg: '#e6e0d0', ink: '#566463', icon: <Cloud className="size-6" aria-hidden />, label: 'brouillard' },
}

const QUEST_STATE: Record<NotionState, string> = { fog: 'À ouvrir', seen: 'Avance', mastered: 'Maîtrisée' }

export function WorldPage({ items, log, quest, today, onSaveQuest }: {
  items: Item[]
  log: LogEntry[]
  quest: Quest
  today: string
  onSaveQuest: (quest: Quest) => void
}) {
  const [layoutOpen, setLayoutOpen] = useState(false)
  const world = useMemo(() => deriveWorld({ items, log, quest }, today), [items, log, quest, today])
  const goalNotions = useMemo(() => {
    const map = new Map<string, Notion>()
    for (const zone of world.zones) for (const notion of zone.notions) if (notion.goalId) map.set(notion.goalId, notion)
    return map
  }, [world])
  // "Réviser une carte" goes straight to a notion that has one; with none, the
  // button says so instead of opening an empty épreuve.
  const reviewHref = useMemo(() => {
    const notion = world.zones.flatMap((zone) => zone.notions).find((it) => it.cards.length > 0)
    return notion ? `/epreuve/${encodeURIComponent(notion.id)}` : null
  }, [world])

  // A brand-new world shows one thing to do, not the whole machine.
  const firstRun = quest.goals.length === 0
  const openGoal = quest.goals.find(isOpenGoal)
  const questHref = openGoal ? `/epreuve/${encodeURIComponent(goalNotionId(openGoal.id))}` : null

  return (
    <PageShell>
      <header className="pt-6">
        <p className="text-[12px] font-semibold tracking-[0.18em] text-[#ffd166] uppercase">Ton monde</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-[clamp(22px,6vw,30px)] leading-[1.25] text-white">Tes objectifs</h1>
          <span className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLayoutOpen(true)}
              className="inline-flex min-h-9 items-center gap-1.5 border-2 border-white/30 bg-white/5 px-2.5 font-display text-[9.5px] tracking-[0.08em] text-white hover:bg-white/12"
            >
              <Settings2 className="size-3.5" aria-hidden />
              ORGANISER
            </button>
            <span className="border-2 border-[#10201f] bg-white px-3 py-1.5 font-display text-[11px] text-teal-900 shadow-[3px_3px_0_rgb(2_22_20/0.45)]">
              NIV. {world.level}
            </span>
          </span>
        </div>

        {firstRun ? (
          <p className="mt-3 max-w-[52ch] text-[15px] leading-[1.45] text-white/88">
            Tu choisis qui tu veux devenir. L’app t’aide à trouver ton prochain pas — un seul, court, faisable aujourd’hui.
          </p>
        ) : (
          <>
            {world.counts.days === 0 && <LoopBand />}

            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <CountChip value={world.counts.goals} one="quête" many="quêtes" />
              <CountChip value={world.counts.mastered} one="notion maîtrisée" many="notions maîtrisées" />
              <CountChip value={world.counts.plays} one="épreuve" many="épreuves" />
              <CountChip value={world.counts.days} one="jour d’actes" many="jours d’actes" />
            </ul>
          </>
        )}
      </header>

      {firstRun ? (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <h2 className="font-display text-[11px] leading-[1.8]">COMMENCE ICI</h2>
            <p className="mt-1 max-w-[52ch] text-[14px] leading-[1.45] text-ink-soft">
              Une phrase suffit. Tu n’as pas à définir toute ta vie : une petite intention suffit pour commencer.
            </p>
            <ol className="mt-4 grid gap-2.5">
              <li className="flex gap-2.5 text-[13.5px] leading-[1.45]">
                <span className="grid size-6 shrink-0 place-items-center border-2 border-[#10201f] bg-[#ffd166] font-display text-[10px]">1</span>
                <span>
                  <span className="font-semibold">Donne un cap.</span> « Qui veux-tu devenir ? » ou « Qu’est-ce que tu veux accomplir ? »
                </span>
              </li>
              <li className="flex gap-2.5 text-[13.5px] leading-[1.45]">
                <span className="grid size-6 shrink-0 place-items-center border-2 border-[#10201f] bg-[#ffd166] font-display text-[10px]">2</span>
                <span>
                  <span className="font-semibold">Donne une situation.</span> « Dans quelle situation veux-tu que ça change ? » L’app en déduit un geste court.
                </span>
              </li>
              <li className="flex gap-2.5 text-[13.5px] leading-[1.45]">
                <span className="grid size-6 shrink-0 place-items-center border-2 border-[#10201f] bg-[#ffd166] font-display text-[10px]">3</span>
                <span>
                  <span className="font-semibold">Agis, puis fais un point.</span> Une phrase sur ce qui s’est passé, et l’app propose la suite.
                </span>
              </li>
            </ol>
            <GoalForm quest={quest} today={today} onSaveQuest={onSaveQuest} compact />
          </section>

          <aside className="grid gap-5">
            <CharacterCard attributes={world.attributes} sum={world.sum} level={world.level} />
          </aside>
        </div>
      ) : (
        // The home screen is a list of blocks: their order and visibility come
        // from the save, so each person arranges their own space without a build.
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
          {quest.blocks.map((id) => {
            switch (id) {
              case 'pas':
                return (
                  <div key={id} className="lg:col-span-2">
                    <NextStepPanel quest={quest} today={today} onSaveQuest={onSaveQuest} questHref={questHref} reviewHref={reviewHref} />
                  </div>
                )
              case 'quetes':
                return (
                  <div key={id} className="grid gap-5 lg:col-span-2">
                    <GoalsPanel quest={quest} notions={goalNotions} items={items} today={today} onSaveQuest={onSaveQuest} />
                    <ClosedQuests quest={quest} onSaveQuest={onSaveQuest} />
                  </div>
                )
              case 'plateau':
                return (
                  <div key={id} className="lg:col-span-2">
                    <DomainMap zones={world.zones} />
                  </div>
                )
              case 'defi':
                return <DefiPanel key={id} quest={quest} />
              case 'personnage':
                return (
                  <div key={id} className="grid gap-5">
                    <CharacterCard attributes={world.attributes} sum={world.sum} level={world.level} />
                    <ReviewNote />
                    <TrialNote plays={world.counts.plays} cards={world.counts.cards} />
                  </div>
                )
              default:
                return null
            }
          })}
        </div>
      )}

      <LayoutDialog open={layoutOpen} onClose={() => setLayoutOpen(false)} quest={quest} onSaveQuest={onSaveQuest} />
    </PageShell>
  )
}

/**
 * The product in four tiles: what becomes what. The home screen used to explain
 * this in paragraphs; the path reads better than the prose.
 */
const LOOP = [
  { icon: Target, label: 'Un cap', note: 'qui tu veux devenir, en une phrase' },
  { icon: Compass, label: 'Une situation', note: 'là où tu veux que ça change' },
  { icon: Sparkles, label: 'Un pas', note: 'court, à faire aujourd’hui' },
  { icon: CheckCircle2, label: 'Un point', note: 'ce qui s’est vraiment passé' },
]

function LoopBand() {
  return (
    <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Le parcours d’un objectif">
      {LOOP.map((step, index) => {
        const Icon = step.icon
        return (
          <li key={step.label} className="border-2 border-white/25 bg-white/5 p-2.5">
            <div className="flex items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center border-2 border-[#10201f] bg-[#ffd166] text-[#10201f]">
                <Icon className="size-3.5" aria-hidden />
              </span>
              <span className="font-display text-[9px] tracking-[0.08em] text-[#ffd166]">ÉTAPE {index + 1}</span>
              {index < LOOP.length - 1 && <ArrowRight className="ml-auto hidden size-3.5 text-white/40 sm:block" aria-hidden />}
            </div>
            <p className="mt-1.5 text-[13px] leading-[1.2] font-semibold text-white">{step.label}</p>
            <p className="mt-0.5 text-[11.5px] leading-[1.3] text-white/70">{step.note}</p>
          </li>
        )
      })}
    </ol>
  )
}

function CountChip({ value, one, many }: { value: number; one: string; many: string }) {
  return (
    <li className="flex items-baseline gap-2 border-2 border-white/20 bg-white/5 px-2.5 py-1.5">
      <span className="font-display text-[15px] text-white">{value}</span>
      <span className="text-[11.5px] leading-[1.2] text-white/70">{value === 1 ? one : many}</span>
    </li>
  )
}

/** The seven-day path on the home screen: where you are, and the next scene. */
function DefiPanel({ quest }: { quest: Quest }) {
  const run = quest.defi

  // A week nobody started stays an invitation: the quest comes first.
  if (!run) {
    return (
      <section className="on-light border-2 border-[#10201f]/30 bg-card p-5 text-ink shadow-card">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[11px] leading-[1.8]">DÉFI · 7 JOURS</h2>
          <span className="font-display text-[9px] tracking-[0.06em] text-ink-soft uppercase">Facultatif</span>
        </div>
        <p className="mt-2 max-w-[56ch] text-[13.5px] leading-[1.45] text-ink-soft">
          Sept scènes courtes, une par jour, écrites pour le domaine de ta quête. Rien à écrire.
        </p>
        <Link
          href="/defi"
          className="mt-3 inline-flex min-h-9 items-center gap-1 text-[12.5px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
        >
          Voir le défi
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>
    )
  }

  const next = defiNext(run)
  const done = defiSolved(run)
  const complete = defiComplete(run)
  // The week follows the quest: without a run, the panel shows the case of the
  // first open goal's domain, so the first scene already speaks about it.
  const activeCase = defiCaseFor(quest.goals.find(isOpenGoal)?.domainId ?? DEFAULT_DOMAIN_ID)
  const plan = defiPlan(run, activeCase.id)
  const day = plan.days.find((it) => it.day === Math.min(next, DEFI_DAYS))!

  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[11px] leading-[1.8]">DÉFI · 7 JOURS</h2>
        <span className="border-2 border-[#10201f]/20 px-1.5 py-0.5 font-display text-[9px] tracking-[0.06em] text-ink-soft">
          {done} / {DEFI_DAYS}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <p className="text-[15px] font-semibold">{plan.title}</p>
        <p className="font-display text-[9px] tracking-[0.06em] text-ink-soft uppercase">
          Jour {day.day} · {day.title}
        </p>
      </div>
      <SceneCard where={plan.case.where} focus={plan.case.focus} day={day.day} />

      <ol className="mt-3 flex gap-1" aria-label={`Progression du défi, ${done} jour${done > 1 ? 's' : ''} sur ${DEFI_DAYS}`}>
        {plan.days.map((it) => (
          <li
            key={it.day}
            className={cx(
              'h-2.5 flex-1 border-2',
              defiRecord(run, it.day) ? 'border-[#10201f] bg-[#ffd166]' : it.day === next ? 'border-[#10201f] bg-white' : 'border-[#10201f]/25 bg-[#e6e0d0]',
            )}
          >
            <span className="sr-only">
              Jour {it.day} : {defiRecord(run, it.day) ? 'fait' : it.day === next ? 'à faire' : 'à venir'}
            </span>
          </li>
        ))}
      </ol>

      {complete ? (
        <p className="mt-3 text-[13.5px] leading-[1.4]">
          <span className="font-semibold">Défi terminé.</span> Ta preuve est écrite : tu as résolu un cas que personne ne t’avait montré.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link
          href="/defi"
          className="inline-flex min-h-10 items-center gap-1.5 border-2 border-[#10201f] bg-teal-900 px-3 text-[12.5px] font-semibold tracking-[0.04em] text-white uppercase shadow-[3px_3px_0_rgb(2_22_20/0.35)] hover:bg-teal-950"
        >
          {complete ? 'Voir ma preuve' : run ? 'Reprendre le défi' : 'Choisir mon cas'}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  )
}

/** A quality to cultivate, offered when writing a direction. */
const QUALITIES = ['Devenir plus éloquent', 'Garder mon sang-froid', 'Oser parler en public', 'Tenir mes engagements']

/**
 * The only place an objective is written. `compact` is the first-run version:
 * one field, then the rest only if the player opens it.
 */
function GoalForm({
  quest,
  today,
  onSaveQuest,
  compact = false,
}: {
  quest: Quest
  today: string
  onSaveQuest: (quest: Quest) => void
  compact?: boolean
}) {
  const [title, setTitle] = useState('')
  const [identity, setIdentity] = useState('')
  const [domainId, setDomainId] = useState<LifeDomainId>('esprit')
  const [targetDate, setTargetDate] = useState('')
  const [nextAction, setNextAction] = useState('')

  const add = () => {
    const clean = title.trim()
    if (!clean) return
    const goal = makeGoal({ title: clean, identity, domainId, date: today, targetDate: targetDate || null, nextAction })
    onSaveQuest({ ...quest, goals: [...quest.goals, goal] })
    setTitle('')
    setIdentity('')
    setTargetDate('')
    setNextAction('')
  }

  const extra = (
    <>
      <Field label="Ce que ça fait de toi">
        <Input
          value={identity}
          maxLength={90}
          placeholder="Quelqu’un qui ose parler, même mal"
          onChange={(e) => setIdentity(e.target.value)}
        />
      </Field>
      <Field label="Date cible" hint="optionnelle">
        <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
      </Field>
      <Field label="Prochaine action" hint="une ligne">
        <Input
          value={nextAction}
          maxLength={90}
          placeholder="Écrire trois cartes sur les salutations"
          onChange={(e) => setNextAction(e.target.value)}
        />
      </Field>
    </>
  )

  return (
    <form
      className={compact ? 'mt-4 grid gap-3' : 'mt-4 grid gap-3 border-t-2 border-line pt-4'}
      onSubmit={(e) => {
        e.preventDefault()
        add()
      }}
    >
      <Field label="Ton objectif" hint={compact ? 'une phrase' : undefined}>
        <Input
          value={title}
          maxLength={90}
          data-autofocus={compact || undefined}
          placeholder="Tenir 20 minutes de conversation en espagnol"
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      {/* Step 1 accepts a quality too: one small intention is enough to start. */}
      <div>
        <p className="text-[11.5px] font-semibold tracking-[0.06em] text-ink-soft uppercase">Ou pars d'une qualité</p>
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {QUALITIES.map((quality) => (
            <li key={quality}>
              <button
                type="button"
                onClick={() => setTitle(quality)}
                className="min-h-8 border-2 border-[#10201f]/25 bg-white px-2 text-[12px] text-ink hover:border-[#10201f]"
              >
                {quality}
              </button>
            </li>
          ))}
        </ul>
      </div>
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
      {compact ? (
        <details className="border-t-2 border-line pt-3">
          <summary className="cursor-pointer text-[12.5px] font-medium text-ink-soft">Plus de détails (facultatif)</summary>
          <div className="mt-3 grid gap-3">{extra}</div>
        </details>
      ) : (
        extra
      )}
      <div>
        <Button type="submit" variant={compact ? 'primary' : 'secondary'} size={compact ? 'md' : 'sm'} disabled={!title.trim()}>
          <Plus />
          Forger la quête
        </Button>
      </div>
    </form>
  )
}

/** The only place an objective is written. One goal, one quest. */
function GoalsPanel({ quest, notions, items, today, onSaveQuest }: {
  quest: Quest
  notions: Map<string, Notion>
  /** The planner's cards, so a quest can show the échéance it serves. */
  items: Item[]
  today: string
  onSaveQuest: (quest: Quest) => void
}) {
  const openGoals = quest.goals.filter(isOpenGoal)

  // Moving a goal moves its quest and its whole history with it: cards and
  // plays follow the goal, never a fixed zone.
  const move = (goal: Goal, next: LifeDomainId) => {
    if (goal.domainId === next) return
    onSaveQuest({ ...quest, goals: quest.goals.map((it) => (it.id === goal.id ? { ...it, domainId: next } : it)) })
  }

  // A quest closes into the archive, never into nothing: it can be reopened,
  // and its cards stay in the save.
  // The one next step, rewritten in place: no dialog, no second screen.
  const updateGoal = (goal: Goal, patch: Partial<Goal>) =>
    onSaveQuest({ ...quest, goals: quest.goals.map((it) => (it.id === goal.id ? { ...it, ...patch } : it)) })

  const setStatus = (goal: Goal, status: GoalStatus) =>
    onSaveQuest({
      ...quest,
      goals: quest.goals.map((it) => (it.id === goal.id ? { ...it, status, closedAt: status === 'active' ? null : today } : it)),
    })

  return (
    <section id="quetes" className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[11px] leading-[1.8]">TES QUÊTES</h2>
        <span className="text-[12px] text-ink-soft">
          {openGoals.length} quête{openGoals.length > 1 ? 's' : ''}
        </span>
      </div>
      {openGoals.length > 0 && (
        <ul className="mt-4 grid gap-2">
          {openGoals.map((goal) => {
            const notion = notions.get(goal.id)
            const state = notion?.state ?? 'fog'
            const tile = TILE[state]
            const steps = stepProgress(goal)
            // The next échéance this quest serves, if the planner holds one.
            const nextTest = items
              .filter((it) => it.kind === 'test' && it.goalId === goal.id && it.date >= today)
              .sort((a, b) => a.date.localeCompare(b.date))[0]
            const paused = goal.status === 'paused'
            const late = daysLate(goal, today)
            return (
              <li
                key={goal.id}
                className={cx(
                  'border-2 border-[#10201f] bg-white p-3 shadow-[2px_2px_0_rgb(16_32_31/0.12)]',
                  paused && 'border-dashed opacity-80',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14.5px] leading-[1.3] font-semibold">{goal.title}</p>
                    {goal.identity && <p className="mt-0.5 text-[12.5px] text-ink-soft">Devenir : {goal.identity}</p>}
                    {nextTest && (
                      <p className="mt-1 inline-flex items-center gap-1.5 border-2 border-[#10201f]/20 bg-[#fff8e6] px-1.5 py-0.5 text-[11.5px] font-semibold">
                        <CalendarCheck className="size-3.5" aria-hidden />
                        Échéance le {longDayLabel(nextTest.date)}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 border-2 border-[#10201f]/20 px-1.5 py-0.5 font-display text-[9px] tracking-[0.06em] text-ink-soft">
                    {GOAL_STATUS[goal.status]}
                  </span>
                </div>
                <NextActionField goal={goal} onSave={(value) => updateGoal(goal, { nextAction: value })} />
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-ink-soft">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-3.5" aria-hidden />
                    <span className="sr-only">Date cible de « {goal.title} »</span>
                    <input
                      type="date"
                      value={goal.targetDate ?? ''}
                      onChange={(e) => updateGoal(goal, { targetDate: e.target.value || null })}
                      className="h-8 rounded-[2px] border-2 border-[#10201f] bg-white px-1.5 text-[11.5px] text-ink"
                    />
                  </span>
                  {late !== null && late >= 0 && (
                    <span className="font-semibold text-[#b91c1c]">{late === 0 ? 'échéance aujourd’hui' : `en retard de ${late} j`}</span>
                  )}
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
                  {steps.total > 0 && (
                    <span>
                      {steps.done} / {steps.total} palier{steps.total > 1 ? 's' : ''}
                    </span>
                  )}
                  <span>
                    {notion?.cards.length ?? 0} carte{(notion?.cards.length ?? 0) > 1 ? 's' : ''}
                  </span>
                  {goal.ritual && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#8a5a12]">
                      <Flame className="size-3.5" aria-hidden />
                      {(() => {
                        const run = ritualStreak(goal.ritual, today)
                        return run > 0 ? `rituel : ${run} jour${run > 1 ? 's' : ''} coché${run > 1 ? 's' : ''}` : 'rituel à reprendre'
                      })()}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1 border-t-2 border-line pt-2">
                  <Link
                    href={`/epreuve/${encodeURIComponent(goalNotionId(goal.id))}`}
                    className="inline-flex min-h-9 items-center gap-1 text-[11.5px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
                  >
                    Ouvrir la quête
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                  <div className="ml-auto flex items-center gap-0.5">
                    <IconButton
                      label={paused ? `Reprendre « ${goal.title} »` : `Mettre « ${goal.title} » en pause`}
                      size="sm"
                      onClick={() => setStatus(goal, paused ? 'active' : 'paused')}
                    >
                      {paused ? <Play /> : <Pause />}
                    </IconButton>
                    <IconButton label={`Marquer « ${goal.title} » atteinte`} size="sm" onClick={() => setStatus(goal, 'done')}>
                      <CheckCircle2 />
                    </IconButton>
                    <IconButton label={`Abandonner « ${goal.title} »`} size="sm" onClick={() => setStatus(goal, 'dropped')}>
                      <Archive />
                    </IconButton>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <GoalForm quest={quest} today={today} onSaveQuest={onSaveQuest} />
    </section>
  )
}

/** Closed quests keep their story: the map forgets them, the archive does not. */
function ClosedQuests({ quest, onSaveQuest }: { quest: Quest; onSaveQuest: (quest: Quest) => void }) {
  const closed = quest.goals.filter((goal) => !isOpenGoal(goal))
  if (closed.length === 0) return null

  const reopen = (goal: Goal) =>
    onSaveQuest({
      ...quest,
      goals: quest.goals.map((it) => (it.id === goal.id ? { ...it, status: 'active', closedAt: null } : it)),
    })

  return (
    <section className="on-light mt-2 border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[11px] leading-[1.8]">QUÊTES CLOSES</h2>
        <span className="text-[12px] text-ink-soft">{closed.length}</span>
      </div>
      <ul className="mt-4 grid gap-2">
        {closed.map((goal) => {
          const notionId = goalNotionId(goal.id)
          const cards = quest.cards.filter((card) => card.notionId === notionId).length
          const plays = quest.plays.filter((play) => play.notionId === notionId)
          const days = new Set(plays.map((play) => play.date))
          for (const step of goal.steps) if (step.doneAt) days.add(step.doneAt)
          const minutes = plays.reduce((total, play) => total + play.minutes, 0)
          const steps = stepProgress(goal)
          return (
            <li key={goal.id} className="border-2 border-[#10201f]/20 bg-white p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[14px] font-semibold">{goal.title}</p>
                <span className="font-display text-[9px] tracking-[0.06em] text-ink-soft">
                  {GOAL_STATUS[goal.status]}
                  {goal.closedAt ? ` · ${longDayLabel(goal.closedAt)}` : ''}
                </span>
              </div>
              {goal.identity && <p className="mt-1 text-[13px] text-ink-soft italic">« {goal.identity} »</p>}
              <TagList className="mt-2">
                <TagItem>
                  <Tag icon={Layers} tone="quiet">
                    {cards} carte{cards > 1 ? 's' : ''}
                  </Tag>
                </TagItem>
                <TagItem>
                  <Tag icon={Target} tone="quiet">
                    {plays.length} épreuve{plays.length > 1 ? 's' : ''}
                  </Tag>
                </TagItem>
                {steps.total > 0 && (
                  <TagItem>
                    <Tag icon={CheckCircle2} tone="quiet">
                      {steps.done} / {steps.total} paliers
                    </Tag>
                  </TagItem>
                )}
                <TagItem>
                  <Tag icon={CalendarDays} tone="quiet">
                    {days.size} jour{days.size > 1 ? 's' : ''}
                  </Tag>
                </TagItem>
                {minutes > 0 && (
                  <TagItem>
                    <Tag icon={Clock} tone="quiet">
                      {formatDuration(minutes)}
                    </Tag>
                  </TagItem>
                )}
              </TagList>
              <div className="mt-2 flex flex-wrap items-center gap-1 border-t-2 border-line pt-2">
                <button
                  type="button"
                  onClick={() => reopen(goal)}
                  className="inline-flex min-h-9 items-center gap-1.5 text-[11.5px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
                >
                  <RotateCcw className="size-3.5" aria-hidden />
                  Rouvrir
                </button>
                {goal.status === 'done' && <ShareGoalButton goal={goal} quest={quest} />}
                <div className="ml-auto flex items-center">
                  <IconButton label={`Supprimer définitivement « ${goal.title} »`} size="sm" onClick={() => onSaveQuest(withoutGoal(quest, goal.id))}>
                    <Trash2 />
                  </IconButton>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The explicit gesture: a pixel card of an achieved quest, drawn locally. */
function ShareGoalButton({ goal, quest }: { goal: Goal; quest: Quest }) {
  const [state, setState] = useState<'idle' | 'busy' | 'shared' | 'downloaded' | 'error'>('idle')

  const run = async () => {
    if (state === 'busy') return
    setState('busy')
    try {
      const outcome = await shareGoalCard(goal, quest)
      setState(outcome === 'cancelled' ? 'idle' : outcome)
    } catch {
      setState('error')
    }
  }

  const label =
    state === 'busy'
      ? 'Dessin…'
      : state === 'shared'
        ? 'Image partagée'
        : state === 'downloaded'
          ? 'Image enregistrée'
          : state === 'error'
            ? 'Impossible, réessaie'
            : 'Partager en image'

  return (
    <button
      type="button"
      onClick={() => void run()}
      disabled={state === 'busy'}
      aria-label={`Partager « ${goal.title} » en image`}
      className="inline-flex min-h-9 items-center gap-1.5 text-[11.5px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4 disabled:opacity-60"
    >
      <Share2 className="size-3.5" aria-hidden />
      {label}
    </button>
  )
}

/** The board: five territories side by side, each quest a case on its ground. */
function DomainMap({ zones }: { zones: Zone[] }) {
  const domains = new Map(zones.filter((zone) => zone.origin === 'domain').map((zone) => [zone.id, zone]))
  const terrain = zones.find((zone) => zone.origin === 'terrain')

  return (
    <section className="border-2 border-[#10201f] bg-[#0a3833] p-2 shadow-[5px_5px_0_rgb(2_22_20/0.45)] sm:p-3">
      <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
        <h2 className="font-display text-[12px] tracking-[0.14em] text-white">LE PLATEAU</h2>
        <span className="text-[12px] text-white/70">
          {domains.size} / {LIFE_DOMAINS.length} territoires ouverts
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {LIFE_DOMAINS.map((domain) => (
          <DomainTerritory key={domain.id} domain={domain} zone={domains.get(domain.id)} />
        ))}
        {terrain && <TerrainStrip zone={terrain} />}
      </div>
    </section>
  )
}

/** One territory: open with its quest cases, or a closed door in the dark. */
function DomainTerritory({ domain, zone }: { domain: (typeof LIFE_DOMAINS)[number]; zone?: Zone }) {
  const [open, setOpen] = useState(false)
  const Icon = subjectIcons[domain.icon]

  if (!zone) {
    return (
      <section className="border-2 border-dashed border-white/30 bg-[#062b27]/70 p-3 text-white/70">
        <div className="flex items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center border-2 border-white/25" style={{ backgroundColor: domain.color, opacity: 0.55 }}>
            <Icon className="size-3.5" aria-hidden />
          </span>
          <h3 className="min-w-0 truncate text-[14px] font-semibold text-white/85">{domain.name}</h3>
          <span className="ml-auto shrink-0 font-display text-[9px] tracking-[0.08em]">FERMÉ</span>
        </div>
        <p className="mt-1 text-[11.5px]">{domain.purpose}</p>
        <p className="mt-2 border-t-2 border-white/15 pt-2 text-[12px] leading-[1.45]">Aucun objectif : ce territoire reste dans le noir.</p>
      </section>
    )
  }

  const lit = zone.notions.filter((notion) => notion.state !== 'fog').length
  const shown = open ? zone.notions : zone.notions.slice(0, 6)
  const hidden = Math.max(0, zone.notions.length - 6)

  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-3 text-ink shadow-[3px_3px_0_rgb(16_32_31/0.3)]">
      <div className="flex items-center gap-2">
        <span className="grid size-7 shrink-0 place-items-center border-2 border-[#10201f]" style={{ backgroundColor: domain.color }}>
          <Icon className="size-3.5" style={{ color: inkFor(domain.color) }} aria-hidden />
        </span>
        <h3 className="min-w-0 truncate text-[14px] font-semibold">{domain.name}</h3>
        <span className="ml-auto shrink-0 font-display text-[10px] text-teal-900">
          {lit}/{zone.notions.length}
        </span>
      </div>
      <p className="mt-1 text-[11.5px] text-ink-soft">{domain.purpose}</p>

      <ul className="mt-2 grid grid-cols-3 gap-x-1.5 gap-y-2.5 border-t-2 border-[#10201f]/12 pt-2">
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
          className="mt-2 inline-flex min-h-9 items-center text-[11.5px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
        >
          {open ? 'Replier' : `+ ${hidden} autre${hidden > 1 ? 's' : ''}`}
        </button>
      )}
    </section>
  )
}

/** The planner's ground runs under the five territories, as one wide strip. */
function TerrainStrip({ zone }: { zone: Zone }) {
  const [open, setOpen] = useState(false)
  const lit = zone.notions.filter((notion) => notion.state !== 'fog').length
  const shown = open ? zone.notions : zone.notions.slice(0, 6)
  const hidden = Math.max(0, zone.notions.length - 6)

  return (
    <section className="on-light border-2 border-[#10201f] bg-[#f1ead8] p-3 text-ink shadow-[3px_3px_0_rgb(16_32_31/0.3)] sm:col-span-2 xl:col-span-3">
      <div className="flex items-center gap-2">
        <span className="grid size-7 shrink-0 place-items-center border-2 border-[#10201f] bg-[#94a3a2]">
          <Compass className="size-3.5" style={{ color: inkFor('#94a3a2') }} aria-hidden />
        </span>
        <h3 className="text-[14px] font-semibold">Ton terrain</h3>
        <span className="ml-auto font-display text-[10px] text-teal-900">
          {lit}/{zone.notions.length}
        </span>
      </div>
      <p className="mt-1 text-[11.5px] text-ink-soft">Ce que le planning a travaillé hors objectifs.</p>
      <ul className="mt-2 grid grid-cols-3 gap-x-2 gap-y-3 border-t-2 border-[#10201f]/12 pt-2 sm:grid-cols-6">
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
          className="mt-2 inline-flex min-h-9 items-center text-[11.5px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
        >
          {open ? 'Replier' : `+ ${hidden} autre${hidden > 1 ? 's' : ''} notion${hidden > 1 ? 's' : ''}`}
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
        className="grid size-[68px] place-items-center border-2 border-[#10201f] shadow-[2px_2px_0_rgb(16_32_31/0.28)] transition-shadow group-hover:shadow-[4px_4px_0_rgb(16_32_31/0.38)] group-focus-visible:shadow-[4px_4px_0_rgb(16_32_31/0.38)]"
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
      <p className="mt-1 text-[11.5px] leading-[1.4] text-ink-soft">
        Ces points viennent des quêtes et des gestes. Les XP de l’en-tête viennent des séances du planning.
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

/** The one-line next step: saved as it is typed, no dialog. */
function NextActionField({ goal, onSave }: { goal: Goal; onSave: (value: string) => void }) {
  const [value, setValue] = useState(goal.nextAction)
  const commit = () => {
    const clean = value.trim()
    if (clean !== goal.nextAction) onSave(clean)
  }
  return (
    <label className="mt-2 block border-2 border-[#10201f]/15 bg-[#fff8e6] px-2 py-1.5">
      <span className="font-display text-[9px] tracking-[0.08em] text-ink-soft uppercase">Prochaine action</span>
      <input
        value={value}
        maxLength={90}
        placeholder="La toute prochaine étape, en une ligne"
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          commit()
          e.currentTarget.blur()
        }}
        className="mt-0.5 h-7 w-full bg-transparent text-[13px] font-semibold text-ink outline-none placeholder:font-normal placeholder:text-ink-soft"
      />
    </label>
  )
}

/** The weekly rendezvous: two minutes, one line per quest. */
function ReviewNote() {
  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-4 text-ink shadow-card">
      <h2 className="font-display text-[11px] leading-[1.8] flex items-center gap-2">
        <CalendarCheck className="size-3.5" aria-hidden />
        LA REVUE DE LA SEMAINE
      </h2>
      <TagList className="mt-3">
        <TagItem>
          <Tag icon={Timer} tone="quiet">
            2 min
          </Tag>
        </TagItem>
        <TagItem>
          <Tag icon={CalendarCheck} tone="quiet">
            1 ligne par quête
          </Tag>
        </TagItem>
        <TagItem>
          <Tag icon={CheckCircle2} tone="quiet">
            3 réponses
          </Tag>
        </TagItem>
      </TagList>
      <Link
        href="/revue"
        className="mt-3 inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
      >
        Faire la revue
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  )
}

/**
 * The space: which blocks the home screen shows, and in what order. The save
 * keeps a list of ids, so nothing is generated and nothing needs a rebuild.
 */
function LayoutDialog({
  open,
  onClose,
  quest,
  onSaveQuest,
}: {
  open: boolean
  onClose: () => void
  quest: Quest
  onSaveQuest: (quest: Quest) => void
}) {
  const shown = quest.blocks
  const hidden = HOME_BLOCKS.filter((block) => !shown.includes(block.id))
  const save = (blocks: HomeBlockId[]) => onSaveQuest({ ...quest, blocks })
  const move = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= shown.length) return
    const next = [...shown]
    ;[next[index], next[target]] = [next[target]!, next[index]!]
    save(next)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Organiser mon accueil"
      description="Montre les blocs qui t’aident, cache les autres, change leur ordre. Rien n’est perdu : tu peux tout remettre."
      width={520}
      footer={
        <>
          <Button onClick={onClose}>C’est bon</Button>
          <Button variant="secondary" onClick={() => save(DEFAULT_HOME_BLOCKS)}>
            Remettre l’ordre de départ
          </Button>
        </>
      }
    >
      <div className="pb-2">
        <ul className="grid gap-2">
          {shown.map((id, index) => {
            const block = HOME_BLOCKS.find((it) => it.id === id)
            if (!block) return null
            return (
              <li key={id} className="flex items-center gap-2 border-2 border-[#10201f]/20 bg-white p-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold">{block.name}</p>
                  <p className="text-[11.5px] text-ink-soft">{block.note}</p>
                </div>
                <IconButton label={`Monter ${block.name}`} size="sm" disabled={index === 0} onClick={() => move(index, -1)}>
                  <ArrowUp />
                </IconButton>
                <IconButton label={`Descendre ${block.name}`} size="sm" disabled={index === shown.length - 1} onClick={() => move(index, 1)}>
                  <ArrowDown />
                </IconButton>
                <IconButton label={`Cacher ${block.name}`} size="sm" onClick={() => save(shown.filter((it) => it !== id))}>
                  <EyeOff />
                </IconButton>
              </li>
            )
          })}
        </ul>

        {hidden.length > 0 && (
          <>
            <p className="mt-4 font-display text-[9px] tracking-[0.08em] text-ink-soft uppercase">Blocs cachés</p>
            <ul className="mt-2 grid gap-2">
              {hidden.map((block) => (
                <li key={block.id} className="flex items-center gap-2 border-2 border-dashed border-[#10201f]/25 p-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-ink-soft">{block.name}</p>
                    <p className="text-[11.5px] text-ink-soft">{block.note}</p>
                  </div>
                  <IconButton label={`Afficher ${block.name}`} size="sm" onClick={() => save([...shown, block.id])}>
                    <Eye />
                  </IconButton>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Dialog>
  )
}

function TrialNote({ plays, cards }: { plays: number; cards: number }) {
  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-4 text-ink shadow-card">
      <h2 className="font-display text-[11px] leading-[1.8]">L’ÉPREUVE</h2>
      <TagList className="mt-3">
        <TagItem>
          <Tag icon={Target} tone="quiet">
            3 sur 5 : la quête avance
          </Tag>
        </TagItem>
        <TagItem>
          <Tag icon={Cloud} tone="quiet">
            échec : elle se rendort
          </Tag>
        </TagItem>
        <TagItem>
          <Tag icon={Lock} tone="quiet">
            rien avant la fin
          </Tag>
        </TagItem>
      </TagList>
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
