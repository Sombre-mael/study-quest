import { AlertTriangle, ArrowRight, CalendarDays, Check, Clock, Cloud, Map, Pause, Play, Timer, User } from 'lucide-react'
import { useMemo } from 'react'

import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { Tag, TagItem, TagList } from '../components/Tag'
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
// The screen reads as tags: what the quest did this week, then one answer.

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
        <TagList className="mt-3">
          <TagItem>
            <Tag icon={Timer} tone="gold">
              2 minutes
            </Tag>
          </TagItem>
          <TagItem>
            <Tag icon={Check}>Ça avance</Tag>
          </TagItem>
          <TagItem>
            <Tag icon={Cloud}>Bloquée</Tag>
          </TagItem>
          <TagItem>
            <Tag icon={Pause}>En pause</Tag>
          </TagItem>
        </TagList>
      </header>

      {open.length === 0 ? (
        <EmptyState
          tone="dark"
          as="h2"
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
              <Tag tone={reviewedThisWeek === open.length ? 'gold' : 'quiet'} icon={Check}>
                {reviewedThisWeek} / {open.length}
              </Tag>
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

                    <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12.5px]">
                      <span className="font-display text-[9px] tracking-[0.08em] text-ink-soft uppercase">Prochaine action</span>
                      {(goal.nextStep?.text || goal.nextAction) ? (
                        <span className="font-semibold text-ink">{goal.nextStep?.text || goal.nextAction}</span>
                      ) : (
                        <span className="text-ink-soft">—</span>
                      )}
                    </p>

                    <TagList className="mt-2">
                      <TagItem>
                        <Tag icon={Clock} tone="quiet">
                          {formatDuration(minutes)}
                        </Tag>
                      </TagItem>
                      <TagItem>
                        <Tag icon={Check} tone="quiet">
                          {acts.length} acte{acts.length > 1 ? 's' : ''}
                        </Tag>
                      </TagItem>
                      {goal.targetDate && (
                        <TagItem>
                          <Tag icon={CalendarDays} tone="quiet">
                            {longDayLabel(goal.targetDate)}
                          </Tag>
                        </TagItem>
                      )}
                      {late !== null && late > 0 && (
                        <TagItem>
                          <Tag icon={AlertTriangle} className="border-[#b91c1c]/40 bg-[#fdecec] text-[#b91c1c]">
                            J+{late}
                          </Tag>
                        </TagItem>
                      )}
                      {paused && (
                        <TagItem>
                          <Tag icon={Pause} tone="quiet">
                            En pause
                          </Tag>
                        </TagItem>
                      )}
                      {fresh && (
                        <TagItem>
                          <Tag icon={review.verdict === 'advancing' ? Check : Cloud} tone="gold">
                            {VERDICT_LABEL[review.verdict]}
                          </Tag>
                        </TagItem>
                      )}
                    </TagList>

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
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          <aside className="grid gap-5">
            <DomainNote domain={emptyDomain} />
            <section className="on-light border-2 border-[#10201f] bg-card p-4 text-ink shadow-card">
              <h2 className="font-display text-[11px] leading-[1.8]">Ce que tu deviens</h2>
              {open.some((goal) => goal.identity) ? (
                <ul className="mt-3 grid gap-2">
                  {open
                    .filter((goal) => goal.identity)
                    .map((goal) => (
                      <li key={goal.id} className="border-l-4 border-[#ffd166] pl-2">
                        <p className="text-[13px] leading-[1.35] font-semibold">{goal.identity}</p>
                        <p className="text-[11.5px] text-ink-soft">{goal.title}</p>
                      </li>
                    ))}
                </ul>
              ) : (
                <TagList className="mt-3">
                  <TagItem>
                    <Tag icon={User} tone="quiet">
                      Aucune identité écrite
                    </Tag>
                  </TagItem>
                </TagList>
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
      <h2 className="font-display text-[11px] leading-[1.8]">Le domaine à réveiller</h2>
      {domain ? (
        <>
          <TagList className="mt-3">
            <TagItem>
              <span className="inline-flex items-center gap-1.5 border-2 border-[#10201f] bg-white px-2 py-0.5 text-[12.5px] font-semibold">
                <span className="size-2.5 border border-[#10201f]" style={{ backgroundColor: domain.color }} aria-hidden />
                {domain.name}
              </span>
            </TagItem>
            <TagItem>
              <Tag tone="quiet">aucune quête</Tag>
            </TagItem>
          </TagList>
          <p className="mt-2 text-[12px] leading-[1.35] text-ink-soft">{domain.purpose}</p>
          <Link
            href="/"
            className="mt-3 inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
          >
            Lui écrire un objectif
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </>
      ) : (
        <TagList className="mt-3">
          <TagItem>
            <Tag icon={Check} tone="quiet">
              Les cinq domaines sont habités
            </Tag>
          </TagItem>
        </TagList>
      )}
    </section>
  )
}
