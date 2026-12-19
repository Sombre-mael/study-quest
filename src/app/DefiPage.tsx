import { ArrowRight, Check, Compass, Flag, Layers, Lightbulb, ListChecks, Pencil, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button } from '../components/Button'
import { longDayLabel } from '../lib/dates'
import {
  DEFI_CARD_LIMIT,
  DEFI_CASES,
  DEFI_DAYS,
  defiCaseFor,
  defiComplete,
  defiNext,
  defiPlan,
  defiRecord,
  defiSolved,
  solveDefiDay,
  startDefi,
  type DefiCard,
  type DefiCase,
  type DefiCaseId,
  type DefiChoice,
  type DefiDay,
  type DefiRun,
} from '../lib/defi'
import { DEFAULT_DOMAIN_ID, LIFE_DOMAINS, isOpenGoal, type Quest } from '../lib/quest'
import { Link } from '../lib/router'
import { playSound } from '../lib/sound'
import { SceneCard } from './DefiScene'
import { PageShell } from './PageShell'

// The seven-day path, played as seven scenes. One mission per day, each with a
// situation (never "Module 1"), two choices and an immediate consequence. The
// last day is a written proof: no choices, no hint, just what you can do.
// Progress lives in the save, so coming back never restarts the week.
//
// The week follows the quest: each life domain has its own case, written in
// that domain's words, and the first screen offers the domain of the first
// open goal. Changing the case restarts the week, so the saved days keep
// meaning the same thing.

export function DefiPage({ quest, today, onSaveQuest }: { quest: Quest; today: string; onSaveQuest: (quest: Quest) => void }) {
  const run = quest.defi
  // The quest chooses the case: its first open goal gives the domain.
  const activeCase = defiCaseFor(quest.goals.find(isOpenGoal)?.domainId ?? DEFAULT_DOMAIN_ID)
  const plan = useMemo(() => defiPlan(run, activeCase.id), [run, activeCase.id])
  const next = defiNext(run)
  const done = defiSolved(run)
  const complete = defiComplete(run)
  // After a solved mission, "la suite" moves on without leaving the page; a
  // reload recomputes the same day from the save.
  const [ahead, setAhead] = useState<number | null>(null)
  const [changing, setChanging] = useState(false)
  const day = plan.days.find((it) => it.day === Math.min(ahead ?? next, DEFI_DAYS))!

  const save = (result: DefiRun) => onSaveQuest({ ...quest, defi: result })
  // Starting a week opens it with a rise; changing the case keeps it quiet.
  const openWeek = (caseId: DefiCaseId) => {
    save(startDefi(caseId, today))
    playSound('start')
  }

  return (
    <PageShell>
      <header className="pt-6">
        <p className="text-[12px] font-semibold tracking-[0.18em] text-[#ffd166] uppercase">Défi · 7 jours</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[clamp(22px,6vw,30px)] leading-[1.25] text-white">{plan.title}</h1>
            <p className="mt-2 max-w-[54ch] text-[15px] text-white/85">{plan.hook}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-white/65">
              <span>
                Ton cas · <span className="font-semibold text-white">{domainName(plan.case.id)}</span>
              </span>
              {run && (
                <button
                  type="button"
                  onClick={() => setChanging((it) => !it)}
                  className="inline-flex min-h-8 items-center gap-1.5 border-2 border-white/45 bg-white/10 px-2.5 text-[12px] font-semibold text-white hover:bg-white/20"
                >
                  <Pencil className="size-3.5" aria-hidden />
                  Changer de cas
                </button>
              )}
              <span aria-hidden>·</span>
              <span>
                {done} / {DEFI_DAYS} missions
              </span>
            </p>
          </div>
          <span className="border-2 border-[#10201f] bg-white px-3 py-1.5 font-display text-[11px] text-teal-900 shadow-[3px_3px_0_rgb(2_22_20/0.45)]">
            {complete ? 'TERMINÉ' : `JOUR ${next}`}
          </span>
        </div>
      </header>

      {!run ? (
        <CasePicker
          suggested={activeCase}
          onSubmit={(picked) => {
            openWeek(picked)
          }}
        />
      ) : changing ? (
        <CasePicker
          suggested={DEFI_CASES[run.caseId]}
          current={run.caseId}
          onCancel={() => setChanging(false)}
          onSubmit={(picked) => {
            openWeek(picked)
            setChanging(false)
          }}
        />
      ) : (
        <>
          <WeekStrip run={run} next={next} days={plan.days} />

          {complete ? (
            <Finished quest={quest} run={run} today={today} days={plan.days} onSaveQuest={onSaveQuest} />
          ) : (
            <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
              <Mission
                key={day.day}
                day={day}
                days={plan.days}
                scene={plan.case}
                run={run}
                onSolve={(choiceId, answer) => {
                  playSound(choiceId === 'proof' ? 'quest' : 'right')
                  save(solveDefiDay(run, day.day, { date: today, choiceId, answer }))
                  // Stay on the scene that was just solved: its consequence and
                  // the next scene are the reward, not an instant jump.
                  setAhead(day.day)
                }}
                onNext={() => {
                  playSound('step')
                  setAhead(null)
                }}
              />
              <aside className="grid gap-5">
                <GainedList run={run} days={plan.days} />
                <ProofNote />
              </aside>
            </div>
          )}
        </>
      )}
    </PageShell>
  )
}

/** The domain's name, or nothing when an old save names an unknown one. */
function domainName(id: string): string {
  return LIFE_DOMAINS.find((it) => it.id === id)?.name ?? ''
}

/**
 * First screen: the week follows the quest, so the case of its domain is
 * offered. Changing the case restarts the week, and says so.
 */
function CasePicker({
  suggested,
  current,
  onSubmit,
  onCancel,
}: {
  suggested: DefiCase
  current?: DefiCaseId
  onSubmit: (caseId: DefiCaseId) => void
  onCancel?: () => void
}) {
  const [picked, setPicked] = useState<DefiCaseId>(current ?? suggested.id)
  const chosen = DEFI_CASES[picked]

  return (
    <section className="on-light mt-5 border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <h2 className="font-display text-[11px] leading-[1.8]">{current ? 'CHANGER DE CAS' : 'SUR QUOI TU JOUES ?'}</h2>
      <p className="mt-1.5 text-[13px] leading-[1.45] text-ink-soft">
        Chaque partie de vie a sa semaine : sept scènes écrites pour elle, pas pour une autre.
        {current ? ' Changer de cas remet les sept jours à zéro.' : ''}
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {LIFE_DOMAINS.map((domain) => {
          const item = DEFI_CASES[domain.id]
          const on = picked === domain.id
          return (
            <button
              key={domain.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                playSound('click')
                setPicked(domain.id)
              }}
              className={[
                'border-2 p-2.5 text-left shadow-[2px_2px_0_rgb(16_32_31/0.14)]',
                on ? 'border-[#10201f] bg-[#fff8e6]' : 'border-[#10201f]/25 bg-white hover:bg-[#fff8e6]',
              ].join(' ')}
            >
              <span className="flex items-center gap-2">
                <span className="size-2.5 shrink-0 border-2 border-[#10201f]" style={{ background: domain.color }} aria-hidden />
                <span className="font-display text-[9px] tracking-[0.1em] uppercase">{domain.name}</span>
                {domain.id === suggested.id && !current && (
                  <span className="ml-auto border-2 border-[#10201f]/25 px-1 text-[10px] font-semibold">ta quête</span>
                )}
              </span>
              <span className="mt-1 block text-[14px] leading-[1.3] font-semibold">{item.title}</span>
              <span className="mt-0.5 block text-[12px] leading-[1.4] text-ink-soft">{item.hook}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={() => onSubmit(chosen.id)}>
          {current ? 'Recommencer sur ce cas' : 'Commencer le jour 1'} <ArrowRight aria-hidden />
        </Button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-[13px] font-semibold text-ink-soft underline decoration-ink-soft/40 underline-offset-4 hover:text-ink"
          >
            Annuler
          </button>
        )}
      </div>
    </section>
  )
}

/** The week at a glance: filled, today's, still ahead. Not a streak. */
function WeekStrip({ run, next, days }: { run: DefiRun | null; next: number; days: DefiDay[] }) {
  return (
    <ol className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2">
      {days.map((it) => {
        const record = defiRecord(run, it.day)
        const current = !record && it.day === next
        return (
          <li
            key={it.day}
            className={[
              'min-w-0 border-2 p-1.5 sm:p-2',
              record
                ? 'border-[#10201f] bg-[#ffd166] text-[#10201f]'
                : current
                  ? 'border-white bg-white/10 text-white'
                  : 'border-white/25 bg-white/[0.04] text-white/55',
            ].join(' ')}
          >
            <p className="flex items-center justify-between gap-1 font-display text-[9px] tracking-[0.06em]">
              J{it.day}
              {record && <Check className="size-3" aria-hidden />}
            </p>
            <p className="mt-1 hidden text-[10.5px] leading-[1.25] sm:block">{record ? it.title : current ? 'Aujourd’hui' : 'À venir'}</p>
            <p className="mt-1 text-[10px] sm:hidden">{record ? '✓' : current ? '•' : '·'}</p>
            {record && <span className="sr-only">{longDayLabel(record.date)}</span>}
          </li>
        )
      })}
    </ol>
  )
}

/**
 * One day, three cards at most: the scene, another format, then the same scene
 * with a hint. Passing never punishes — the day stays open.
 */
function Mission({
  day,
  days,
  scene,
  run,
  onSolve,
  onNext,
}: {
  day: DefiDay
  days: DefiDay[]
  scene: DefiCase
  run: DefiRun | null
  onSolve: (choiceId: string, answer?: string | null) => void
  onNext: () => void
}) {
  const [step, setStep] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [answer, setAnswer] = useState('')
  const [passedOut, setPassedOut] = useState(false)

  const record = defiRecord(run, day.day)
  const card: DefiCard = step === 1 ? day.alt : day.card
  const guided = step === 2
  const choice = card.choices.find((it) => it.id === picked) ?? null
  const right = !!choice?.ok
  const following = days.find((it) => it.day === day.day + 1)

  // A day solved earlier reads as a result; the same day just solved keeps
  // its consequence on screen (the save already happened above).
  if (record && !right) return <Solved day={day} run={run} following={following} />

  const choose = (it: DefiChoice) => {
    setPicked(it.id)
    if (!it.ok) playSound('wrong')
    if (it.ok) onSolve(it.id)
  }

  const pass = () => {
    setPicked(null)
    if (step + 1 >= DEFI_CARD_LIMIT) setPassedOut(true)
    else setStep(step + 1)
  }

  const proof = day.proof

  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[11px] leading-[1.8]">
          JOUR {day.day} · {day.title.toUpperCase()}
        </h2>
      </div>

      <SceneCard where={scene.where} focus={scene.focus} day={day.day} />
      <p className="mt-2 border-2 border-[#10201f] bg-[#fff8e6] px-3.5 py-3 text-[14.5px] leading-[1.45] font-semibold">{card.scene}</p>
      {!proof && <FormatLadder step={step} onSelect={(index) => { setPicked(null); setStep(index) }} />}

      {proof ? (
        <ProofForm prompt={proof.prompt} answer={answer} setAnswer={setAnswer} onSubmit={() => onSolve('proof', answer)} />
      ) : (
        <>
          <p className="mt-4 text-[14.5px] leading-[1.4] font-semibold">{card.question}</p>
          {guided && <p className="mt-2 border-l-4 border-[#d97706] pl-3 text-[13px] leading-[1.45] text-ink-soft">{day.hint}</p>}

          {right ? (
            <div className="mt-3 border-2 border-[#166534] bg-[#e3f5ec] px-4 py-3">
              <p className="flex items-center gap-1.5 font-display text-[9px] tracking-[0.1em] text-[#166534] uppercase">
                <Check className="size-3.5" aria-hidden /> Bonne piste
              </p>
              <p className="mt-1.5 text-[14px] leading-[1.45]">{choice!.verdict}</p>
            </div>
          ) : (
            <>
              <div className="mt-3 grid gap-2">
                {card.choices.map((it) => {
                  const isPicked = picked === it.id
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => choose(it)}
                      aria-pressed={isPicked}
                      className={[
                        'w-full border-2 px-3.5 py-3 text-left text-[14px] leading-[1.4] font-semibold shadow-[3px_3px_0_rgb(16_32_31/0.14)] transition-colors',
                        isPicked
                          ? 'border-[#b91c1c] bg-[#fdecec]'
                          : 'border-[#10201f] bg-white hover:bg-[#fff8e6]',
                      ].join(' ')}
                    >
                      {it.label}
                    </button>
                  )
                })}
              </div>

              {choice && !choice.ok && (
                <div className="mt-3 border-2 border-[#b91c1c]/40 bg-[#fdecec] px-4 py-3" role="status">
                  <p className="text-[14px] leading-[1.45]">{choice.verdict}</p>
                  <p className="mt-1.5 text-[12.5px] text-ink-soft">Rien de perdu : l’autre piste est là.</p>
                </div>
              )}
            </>
          )}
        </>
      )}

      {!right && !proof && (
        <div className="mt-4 border-t-2 border-line pt-3">
          {passedOut ? (
            <div className="text-[13px] leading-[1.5] text-ink-soft">
              <p className="font-semibold text-ink">Trois cartes, pas plus.</p>
              <p className="mt-0.5">
                Rien n’est perdu : la scène t’attend demain.{' '}
                <Link href="/" className="font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4">
                  Retour au monde
                </Link>
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={pass}
              className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-semibold text-ink-soft underline decoration-ink-soft/40 underline-offset-4 hover:text-ink"
            >
              {step === 0 ? 'Autre carte' : guided ? 'On arrête là' : 'Autre format'}
              <ArrowRight className="size-3.5" aria-hidden />
            </button>
          )}
        </div>
      )}

      {right && (
        <Solved
          day={day}
          run={run}
          following={following}
          after
          onNext={
            following && !defiRecord(run, following.day)
              ? () => {
                  onNext()
                }
              : undefined
          }
        />
      )}
    </section>
  )
}

/** What the day just made true, and the scene that comes next. */
function Solved({
  day,
  run,
  following,
  after = false,
  onNext,
}: {
  day: DefiDay
  run: DefiRun | null
  following?: DefiDay
  after?: boolean
  onNext?: () => void
}) {
  const record = defiRecord(run, day.day)
  return (
    <div className={after ? 'mt-4 border-t-2 border-line pt-4' : ''}>
      {!after && record && (
        <p className="flex items-center gap-2 text-[13px] font-semibold text-[#166534]">
          <Check className="size-4" aria-hidden /> Fait le {longDayLabel(record.date)}
        </p>
      )}
      <p className="mt-1.5 font-display text-[9px] tracking-[0.1em] text-teal-900 uppercase">Ce que tu viens de réussir</p>
      <p className="mt-1 text-[14.5px] leading-[1.4] font-semibold">{day.gained}</p>
      {following ? (
        <div className="mt-3 border-2 border-[#10201f]/15 bg-[#eef6f5] px-3 py-3">
          <p className="font-display text-[9px] tracking-[0.1em] text-teal-900 uppercase">Demain · jour {following.day}</p>
          <p className="mt-1 text-[13.5px] leading-[1.45] text-ink-soft">{following.card.scene}</p>
        </div>
      ) : (
        <p className="mt-3 text-[13.5px] leading-[1.45] text-ink-soft">Dernière scène. Ta preuve t’attend.</p>
      )}
      {after && (
        <div className="mt-4 flex flex-wrap gap-2">
          {onNext && (
            <Button onClick={onNext}>
              Mission suivante <ArrowRight aria-hidden />
            </Button>
          )}
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-2 border-2 border-[#10201f] bg-white px-4 text-[13px] font-semibold text-ink shadow-[3px_3px_0_rgb(16_32_31/0.2)] hover:bg-[#fff8e6]"
          >
            Retour au monde
          </Link>
        </div>
      )}
    </div>
  )
}

function ProofForm({
  prompt,
  answer,
  setAnswer,
  onSubmit,
}: {
  prompt: string
  answer: string
  setAnswer: (value: string) => void
  onSubmit: () => void
}) {
  return (
    <div className="mt-4">
      <p className="border-2 border-[#10201f]/20 bg-[#eef6f5] px-3 py-2.5 text-[13.5px] leading-[1.45]">{prompt}</p>
      <label className="mt-3 block font-display text-[9px] tracking-[0.1em] text-ink-soft uppercase" htmlFor="defi-proof">
        Ta réponse, sans indice
      </label>
      <textarea
        id="defi-proof"
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        rows={4}
        maxLength={600}
        placeholder="1. … 2. … 3. …"
        className="mt-1.5 w-full resize-y border-2 border-[#10201f] bg-white px-3 py-2 text-[14px] leading-[1.5]"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={onSubmit} disabled={answer.trim().length < 12}>
          <Flag aria-hidden /> Poser ma preuve
        </Button>
        <span className="text-[12px] text-ink-soft">Douze caractères minimum. Personne ne note, on compare.</span>
      </div>
    </div>
  )
}

/** After the seventh day: the proof, the recap, and what it is worth. */
function Finished({
  quest,
  run,
  today,
  days,
  onSaveQuest,
}: {
  quest: Quest
  run: DefiRun | null
  today: string
  days: DefiDay[]
  onSaveQuest: (quest: Quest) => void
}) {
  const proof = defiRecord(run, DEFI_DAYS)
  const [draft, setDraft] = useState(proof?.answer ?? '')
  const gains = useMemo(() => days.map((it) => ({ day: it.day, title: it.title, gained: it.gained })), [days])

  return (
    <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-[#b45309]" aria-hidden />
          <h2 className="font-display text-[11px] leading-[1.8]">Ta preuve</h2>
        </div>
        <p className="mt-2 text-[13px] leading-[1.45] text-ink-soft">Un cas neuf, ta réponse, la comparaison. Pas un badge.</p>

        <div className="mt-4 border-2 border-[#10201f] bg-[#fff8e6] px-4 py-3">
          <p className="font-display text-[9px] tracking-[0.1em] text-ink-soft uppercase">Ta réponse · {proof ? longDayLabel(proof.date) : today}</p>
          <p className="mt-1.5 text-[14.5px] leading-[1.5] whitespace-pre-wrap">{proof?.answer ?? draft}</p>
        </div>

        <div className="mt-3 border-2 border-[#166534] bg-[#e3f5ec] px-4 py-3">
          <p className="font-display text-[9px] tracking-[0.1em] text-[#166534] uppercase">La réponse attendue</p>
          <p className="mt-1.5 text-[13.5px] leading-[1.5]">{days.find((it) => it.day === DEFI_DAYS)?.proof?.model}</p>
        </div>

        {proof?.answer && (
          <div className="mt-3">
            <label className="font-display text-[9px] tracking-[0.1em] text-ink-soft uppercase" htmlFor="defi-rewrite">
              Réécrire ma preuve
            </label>
            <textarea
              id="defi-rewrite"
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="mt-1.5 w-full resize-y border-2 border-[#10201f] bg-white px-3 py-2 text-[14px]"
            />
            <Button
              variant="secondary"
              size="sm"
              className="mt-2"
              disabled={draft.trim().length < 12 || draft.trim() === proof.answer}
              onClick={() => {
                const next = { ...run!, days: run!.days.map((it) => (it.day === DEFI_DAYS ? { ...it, answer: draft.trim() } : it)) }
                onSaveQuest({ ...quest, defi: next })
              }}
            >
              Enregistrer
            </Button>
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/" className="inline-flex min-h-10 items-center gap-2 border-2 border-[#10201f] bg-white px-4 text-[13px] font-semibold text-ink shadow-[3px_3px_0_rgb(16_32_31/0.2)] hover:bg-[#fff8e6]">
            Retour au monde <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>

      <aside className="grid gap-5">
        <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
          <h2 className="font-display text-[11px] leading-[1.8]">Ce que tu sais faire</h2>
          <p className="mt-1 text-[12.5px] text-ink-soft">Sept gestes, dans l’ordre où tu les as appris.</p>
          <ol className="mt-3 grid gap-2">
            {gains.map((it) => (
              <li key={it.day} className="flex gap-2 border-t-2 border-line pt-2 text-[12.5px] leading-[1.4] first:border-0 first:pt-0">
                <span className="font-display text-[9px] text-ink-soft">J{it.day}</span>
                <span>{it.gained}</span>
              </li>
            ))}
          </ol>
        </section>
        <ProofNote />
      </aside>
    </div>
  )
}

function GainedList({ run, days }: { run: DefiRun | null; days: DefiDay[] }) {
  const solved = days.filter((it) => defiRecord(run, it.day))
  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <h2 className="font-display text-[11px] leading-[1.8]">Ce que tu sais déjà</h2>
      {solved.length === 0 ? (
        <p className="mt-2 text-[13px] leading-[1.45] text-ink-soft">Rien encore — la première scène suffit pour ce soir.</p>
      ) : (
        <ol className="mt-2 grid gap-2">
          {solved.map((it) => (
            <li key={it.day} className="flex gap-2 text-[12.5px] leading-[1.4]">
              <Check className="mt-0.5 size-3.5 shrink-0 text-[#166534]" aria-hidden />
              <span>{it.gained}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 flex items-start gap-1.5 border-t-2 border-line pt-3 text-[12px] leading-[1.4] text-ink-soft">
        <Compass className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Chaque scène compte pour elle-même ; rien ne se perd si tu manques un jour.
      </p>
    </section>
  )
}

function ProofNote() {
  return (
    <section className="on-light border-2 border-[#10201f]/20 bg-[#fff8e6] p-5 text-ink">
      <h2 className="font-display text-[11px] leading-[1.8]">La règle du jeu</h2>
      <ul className="mt-2 grid gap-2 text-[12.5px] leading-[1.35]">
        {['Une scène, deux choix', 'Trois cartes au maximum', 'Changer de cas remet les sept jours à zéro', 'Jour 7 : aucun indice'].map((rule) => (
          <li key={rule} className="flex items-baseline gap-2">
            <span className="size-1.5 shrink-0 -translate-y-px bg-teal-900" aria-hidden />
            {rule}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The three formats as icons: the scene, its traces, then the hint. */
const FORMATS = [
  { icon: Layers, label: 'La scène' },
  { icon: ListChecks, label: 'Traces' },
  { icon: Lightbulb, label: 'Indice' },
]

function FormatLadder({ step, onSelect }: { step: number; onSelect: (index: number) => void }) {
  return (
    <ol className="mt-2 flex items-stretch gap-1.5" aria-label={`Format ${step + 1} sur ${DEFI_CARD_LIMIT}`}>
      {FORMATS.map((format, index) => {
        const Icon = format.icon
        const current = index === step
        const reached = index <= step
        return (
          <li key={format.label} className="min-w-0 flex-1">
            <button
              type="button"
              disabled={!reached}
              aria-current={current ? 'step' : undefined}
              onClick={() => reached && !current && onSelect(index)}
              className={[
                'flex w-full items-center justify-center gap-1.5 border-2 px-1.5 py-1 font-display text-[9px] tracking-[0.04em] uppercase',
                current
                  ? 'border-[#10201f] bg-[#ffd166] text-[#10201f]'
                  : reached
                    ? 'border-[#10201f]/30 bg-white text-ink-soft hover:bg-[#fff8e6]'
                    : 'border-dashed border-[#10201f]/20 text-ink-soft/50',
              ].join(' ')}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{format.label}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
