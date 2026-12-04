import { ArrowRight, Check, Cloud, Map, Pause, Play } from 'lucide-react'
import { useMemo } from 'react'

import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { addDays, longDayLabel, weekLabel, weekStart, type ISODate } from '../lib/dates'
import { formatDuration } from '../lib/format'
import {
  daysLate,
  domainOf,
  goalNotionId,
  isOpenGoal,
  LIFE_DOMAINS,
  reviewGoal,
  type Goal,
  type Quest,
  type ReviewVerdict,
} from '../lib/quest'
import { Link, navigate } from '../lib/router'
import { deriveWorld } from '../lib/world'
import { PageShell } from './PageShell'

// The weekly rendezvous: two minutes, every quest on one line, three answers,
// and the domain left empty to wake up. It is the recurring counterweight to
// the abandoned table — the only other appointment the app had was the épreuve.

const VERDICT_LABEL: Record<ReviewVerdict, string> = { advancing: 'Ça avance', blocked: 'Bloquée' }

export function WeeklyReviewPage({ items, log, quest, today, onSaveQuest }: {
  items: Parameters<typeof deriveWorld>[0]['items']
  log: Parameters<typeof deriveWorld>[0]['log']
  quest: Quest
  today: ISODate
  onSaveQuest: (quest: Quest) => void
}) {
  const world = useMemo(() => deriveWorld({ items, log, quest }, today), [items, log, quest, today])
  const open = quest.goals.filter(isOpenGoal)
  const week = weekStart(today)
  const windowStart = addDays(today, -6)
  const reviewedThisWeek = open.filter((goal) => {
    const review = quest.reviews[goal.id]
    return !!review && review.date >= week
  }).length
  const emptyDomain = LIFE_DOMAINS.find((domain) => !open.some((goal) => goal.domainId === domain.id))

  // A verdict is a memory, not a change: the pause is the only thing it moves.
  const setVerdict = (goal: Goal, verdict: ReviewVerdict) => onSaveQuest(reviewGoal(quest, goal.id, verdict, today))
  const setStatus = (goal: Goal, paused: boolean) =>
    onSaveQuest({
      ...quest,
      goals: quest.goals.map((it) => (it.id === goal.id ? { ...it, status: paused ? 'paused' : 'active', closedAt: paused ? today : null } : it)),
    })

  return (
    <PageShell>
      <header className="pt-6">
        <p className="text-[12px] font-semibold tracking-[0.18em] text-[#ffd166] uppercase">Semaine du {weekLabel(week)}</p>
        <h1 className="mt-2 font-display text-[clamp(22px,6vw,30px)] leading-[1.25] text-white">La revue de la semaine</h1>
        <p className="mt-2 max-w-[54ch] text-[15px] text-white/85">
          Deux minutes. Chaque quête sur une ligne, une seule réponse : ça avance, c’est bloqué, ou ça se repose. Rien d’autre à remplir.
        </p>
      </header>

      {open.length === 0 ? (
        <EmptyState
          tone="dark"
          as="h1"
          icon={<Map />}
          title="Rien à passer en revue"
          body="La revue a besoin d’une quête à faire avancer. Écris un objectif, puis reviens ici chaque semaine."
          actions={
            <Button variant="pill" onClick={() => navigate('/')}>
              Écrire un objectif
            </Button>
          }
        />
      ) : (
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[11px] leading-[1.8]">TES QUÊTES</h2>
              <span className="text-[12px] text-ink-soft">
                {reviewedThisWeek} / {open.length} revue{open.length > 1 ? 's' : ''} cette semaine
              </span>
            </div>

            <ul className="mt-4 grid gap-2">
              {open.map((goal) => {
                const notionId = goalNotionId(goal.id)
                const acts = world.acts.filter((act) => act.notionId === notionId && act.date >= windowStart && act.date <= today)
                const minutes = acts.reduce((total, act) => total + act.minutes, 0)
                const late = daysLate(goal, today)
                const review = quest.reviews[goal.id]
                const fresh = !!review && review.date >= week
                const paused = goal.status === 'paused'
                return (
                  <li
                    key={goal.id}
                    className={
                      paused
                        ? 'border-2 border-dashed border-[#10201f]/40 bg-white p-3 opacity-85'
                        : 'border-2 border-[#10201f] bg-white p-3 shadow-[2px_2px_0_rgb(16_32_31/0.12)]'
                    }
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[14.5px] leading-[1.3] font-semibold">{goal.title}</p>
                        {goal.identity && <p className="mt-0.5 text-[12.5px] text-ink-soft italic">« {goal.identity} »</p>}
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[11.5px] text-ink-soft">
                        <span className="size-2 border border-[#10201f]" style={{ backgroundColor: domainOf(goal.domainId).color }} aria-hidden />
                        {domainOf(goal.domainId).name}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[12.5px] text-ink-soft">
                      {goal.nextAction ? (
                        <>
                          Prochaine action : <span className="font-semibold text-ink">{goal.nextAction}</span>
                        </>
                      ) : (
                        'Pas encore de prochaine action — une ligne suffit.'
                      )}
                    </p>

                    <p className="mt-1 text-[11.5px] text-ink-soft">
                      Cette semaine : {minutes > 0 ? formatDuration(minutes) : 'aucun acte'} · {acts.length} acte{acts.length > 1 ? 's' : ''}
                      {goal.targetDate ? ` · échéance le ${longDayLabel(goal.targetDate)}` : ''}
                      {late !== null && late > 0 ? ` · en retard de ${late} j` : ''}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t-2 border-line pt-2">
                      <Button
                        size="sm"
                        variant={fresh && review.verdict === 'advancing' ? 'primary' : 'secondary'}
                        onClick={() => setVerdict(goal, 'advancing')}
                      >
                        <Check />
                        Ça avance
                      </Button>
                      <Button size="sm" variant={fresh && review.verdict === 'blocked' ? 'primary' : 'secondary'} onClick={() => setVerdict(goal, 'blocked')}>
                        <Cloud />
                        Bloquée
                      </Button>
                      {paused ? (
                        <Button size="sm" variant="secondary" onClick={() => setStatus(goal, false)}>
                          <Play />
                          Reprendre
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => setStatus(goal, true)}>
                          <Pause />
                          En pause
                        </Button>
                      )}
                      {fresh && (
                        <span className="ml-auto text-[11.5px] text-ink-soft">
                          {VERDICT_LABEL[review.verdict]} · {longDayLabel(review.date)}
                        </span>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>

            <p className="mt-4 border-t-2 border-line pt-3 text-[12.5px] text-ink-soft">
              Une quête bloquée n’est pas une quête perdue : réécris sa prochaine action sur la carte de tes objectifs.
            </p>
          </section>

          <aside className="grid gap-5">
            <DomainNote domain={emptyDomain} />
            <section className="on-light border-2 border-[#10201f] bg-card p-4 text-ink shadow-card">
              <h2 className="font-display text-[11px] leading-[1.8]">CE QUE TU DEVIENS</h2>
              {open.some((goal) => goal.identity) ? (
                <ul className="mt-2 grid gap-1.5 text-[13px] text-ink-soft">
                  {open
                    .filter((goal) => goal.identity)
                    .map((goal) => (
                      <li key={goal.id}>
                        <span className="font-semibold text-ink">{goal.identity}</span> · {goal.title}
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="mt-2 text-[13px] text-ink-soft">
                  Aucune phrase d’identité encore. Ajoute « ce que ça fait de toi » à un objectif.
                </p>
              )}
            </section>
          </aside>
        </div>
      )}
    </PageShell>
  )
}

/** The domain with no quest: the one the map shows as an empty room. */
function DomainNote({ domain }: { domain?: (typeof LIFE_DOMAINS)[number] }) {
  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-4 text-ink shadow-card">
      <h2 className="font-display text-[11px] leading-[1.8]">LE DOMAINE À RÉVEILLER</h2>
      {domain ? (
        <>
          <p className="mt-2 flex items-center gap-2 text-[14px] font-semibold">
            <span className="size-2.5 border border-[#10201f]" style={{ backgroundColor: domain.color }} aria-hidden />
            {domain.name}
          </p>
          <p className="mt-1 text-[13px] text-ink-soft">{domain.purpose}. Aucune quête n’y vit encore.</p>
          <Link
            href="/"
            className="mt-3 inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
          >
            Lui écrire un objectif
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </>
      ) : (
        <p className="mt-2 text-[13px] text-ink-soft">Les cinq domaines sont habités. Rien à réveiller cette semaine.</p>
      )}
    </section>
  )
}
