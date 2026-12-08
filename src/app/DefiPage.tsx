import { ArrowRight, Check, Compass, Flag, Layers, Lightbulb, ListChecks, Pencil, Sparkles } from 'lucide-react'
import { useMemo, useState, type ReactElement } from 'react'

import { Button } from '../components/Button'
import { longDayLabel } from '../lib/dates'
import {
  DEFI_CARD_LIMIT,
  DEFI_DAYS,
  DEFI_DEFAULT_EXAMPLE,
  DEFI_EXAMPLES,
  defiComplete,
  defiExample,
  defiNext,
  defiPlan,
  defiRecord,
  defiSolved,
  setDefiExample,
  solveDefiDay,
  startDefi,
  type DefiCard,
  type DefiChoice,
  type DefiDay,
  type DefiExample,
  type DefiRun,
} from '../lib/defi'
import type { Quest } from '../lib/quest'
import { Link } from '../lib/router'
import { PageShell } from './PageShell'

// The seven-day path, played as seven scenes. One mission per day, each with a
// situation (never "Module 1"), two choices and an immediate consequence. The
// last day is a written proof: no choices, no hint, just what you can do.
// Progress lives in the save, so coming back never restarts the week.
//
// The scene is written by the player: the first screen asks where it happens
// and what cannot exist twice, and every card is rewritten around it. Changing
// the example later leaves the solved days untouched.

export function DefiPage({ quest, today, onSaveQuest }: { quest: Quest; today: string; onSaveQuest: (quest: Quest) => void }) {
  const run = quest.defi
  const plan = useMemo(() => defiPlan(run?.example), [run?.example])
  const next = defiNext(run)
  const done = defiSolved(run)
  const complete = defiComplete(run)
  // After a solved mission, "la suite" moves on without leaving the page; a
  // reload recomputes the same day from the save.
  const [ahead, setAhead] = useState<number | null>(null)
  const [changing, setChanging] = useState(false)
  const day = plan.days.find((it) => it.day === Math.min(ahead ?? next, DEFI_DAYS))!

  const save = (result: DefiRun) => onSaveQuest({ ...quest, defi: result })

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
                Ton exemple · <span className="font-semibold text-white">{plan.example.where}</span>
              </span>
              {run && (
                <button
                  type="button"
                  onClick={() => setChanging((it) => !it)}
                  className="inline-flex min-h-8 items-center gap-1.5 border-2 border-white/45 bg-white/10 px-2.5 text-[12px] font-semibold text-white hover:bg-white/20"
                >
                  <Pencil className="size-3.5" aria-hidden />
                  Changer d’exemple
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
        <ExamplePicker
          onSubmit={(example) => {
            save(startDefi(example, today))
          }}
        />
      ) : changing ? (
        <ExamplePicker
          current={run.example}
          onCancel={() => setChanging(false)}
          onSubmit={(example) => {
            save(setDefiExample(run, example))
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
                example={plan.example}
                run={run}
                onSolve={(choiceId, answer) => {
                  save(solveDefiDay(run, day.day, { date: today, choiceId, answer }))
                  // Stay on the scene that was just solved: its consequence and
                  // the next scene are the reward, not an instant jump.
                  setAhead(day.day)
                }}
                onNext={() => setAhead(null)}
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

/** First screen: the scene is the player's, so it is written before day one. */
function ExamplePicker({
  current,
  onSubmit,
  onCancel,
}: {
  current?: DefiExample
  onSubmit: (example: DefiExample) => void
  onCancel?: () => void
}) {
  const [where, setWhere] = useState(current?.where ?? DEFI_DEFAULT_EXAMPLE.where)
  const [thing, setThing] = useState(current?.thing ?? DEFI_DEFAULT_EXAMPLE.thing)
  const clean = defiExample({ where, thing })

  return (
    <section className="on-light mt-5 border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <h2 className="font-display text-[11px] leading-[1.8]">{current ? 'TON EXEMPLE, RÉÉCRIT' : 'SUR QUEL EXEMPLE TU JOUES ?'}</h2>
      <p className="mt-1.5 text-[13px] leading-[1.45] text-ink-soft">
        Où ça se passe, et ce qui ne peut exister qu’une fois.{current ? ' Les jours faits ne bougent pas.' : ''}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {DEFI_EXAMPLES.map((it) => {
          const picked = it.where === where && it.thing === thing
          return (
            <button
              key={it.where}
              type="button"
              onClick={() => {
                setWhere(it.where)
                setThing(it.thing)
              }}
              className={[
                'border-2 px-2 py-1 text-[11.5px] font-semibold shadow-[2px_2px_0_rgb(16_32_31/0.14)]',
                picked ? 'border-[#10201f] bg-[#ffd166]' : 'border-[#10201f]/25 bg-white hover:bg-[#fff8e6]',
              ].join(' ')}
            >
              {it.where}
            </button>
          )
        })}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="font-display text-[9px] tracking-[0.1em] text-ink-soft uppercase">Où ça se passe</span>
          <input
            value={where}
            onChange={(e) => setWhere(e.target.value)}
            maxLength={60}
            placeholder="le club de grimpe"
            className="mt-1 h-10 w-full border-2 border-[#10201f] bg-white px-2.5 text-[14px]"
          />
        </label>
        <label className="block">
          <span className="font-display text-[9px] tracking-[0.1em] text-ink-soft uppercase">Ce qui ne peut exister qu’une fois</span>
          <input
            value={thing}
            onChange={(e) => setThing(e.target.value)}
            maxLength={80}
            placeholder="la dernière place du cours de 18 h"
            className="mt-1 h-10 w-full border-2 border-[#10201f] bg-white px-2.5 text-[14px]"
          />
        </label>
      </div>

      <p className="mt-2 text-[12px] leading-[1.45] text-ink-soft">
        Écris-le comme dans une phrase : « deux personnes ont obtenu <span className="font-semibold text-ink">{thing || '…'}</span> en même
        temps ».
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button onClick={() => clean && onSubmit(clean)} disabled={!clean}>
          {current ? 'Garder cet exemple' : 'Commencer le jour 1'} <ArrowRight aria-hidden />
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
  example,
  run,
  onSolve,
  onNext,
}: {
  day: DefiDay
  days: DefiDay[]
  example: DefiExample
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

      <SceneCard where={example.where} thing={example.thing} day={day.day} />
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
          <h2 className="font-display text-[11px] leading-[1.8]">TA PREUVE</h2>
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
          <h2 className="font-display text-[11px] leading-[1.8]">CE QUE TU SAIS FAIRE</h2>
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
      <h2 className="font-display text-[11px] leading-[1.8]">CE QUE TU SAIS DÉJÀ</h2>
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
        Les jours s’enchaînent ; la série ne décide rien.
      </p>
    </section>
  )
}

function ProofNote() {
  return (
    <section className="on-light border-2 border-[#10201f]/20 bg-[#fff8e6] p-5 text-ink">
      <h2 className="font-display text-[11px] leading-[1.8]">LA RÈGLE DU JEU</h2>
      <ul className="mt-2 grid gap-2 text-[12.5px] leading-[1.35]">
        {['Une scène, deux choix', 'Trois cartes au maximum', 'Changer d’exemple garde les jours faits', 'Jour 7 : aucun indice'].map((rule) => (
          <li key={rule} className="flex items-baseline gap-2">
            <span className="size-1.5 shrink-0 -translate-y-px bg-teal-900" aria-hidden />
            {rule}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** One person, blocky and facing the middle of the room. */
function Figure({ x, color }: { x: number; color: string }) {
  return (
    <>
      {/* hair, face, two eyes: a person, not a box */}
      <rect x={x + 2} y="7" width="5" height="1" fill="#2b2a26" />
      <rect x={x + 2} y="8" width="5" height="3" fill="#e9c9a3" />
      <rect x={x + 3} y="9" width="1" height="1" fill="#10201f" />
      <rect x={x + 5} y="9" width="1" height="1" fill="#10201f" />
      <rect x={x} y="11" width="1" height="4" fill={color} />
      <rect x={x + 7} y="11" width="1" height="4" fill={color} />
      <rect x={x + 1} y="11" width="6" height="5" fill={color} />
      <rect x={x + 1} y="15" width="6" height="1" fill="#10201f" />
      <rect x={x + 2} y="16" width="2" height="3" fill="#1d3b38" />
      <rect x={x + 5} y="16" width="2" height="3" fill="#1d3b38" />
    </>
  )
}

/**
 * The thing that cannot exist twice: a numbered ticket on a pedestal. The 1 is
 * drawn pixel by pixel, so it reads at any size the picture is rendered.
 */
function Thing({ x, y = 9, color = '#ffd166' }: { x: number; y?: number; color?: string }) {
  return (
    <>
      {/* the pedestal is lighter than the floor, or it disappears into it */}
      <rect x={x - 1} y="17" width="11" height="2" fill="#1b5a51" />
      <rect x={x} y="16" width="9" height="1" fill="#2a6f64" />
      {/* the ticket: outline, paper, then the number */}
      <rect x={x} y={y} width="9" height="7" fill="#10201f" />
      <rect x={x + 1} y={y + 1} width="7" height="5" fill={color} />
      <rect x={x + 4} y={y + 2} width="1" height="1" fill="#10201f" />
      <rect x={x + 3} y={y + 3} width="2" height="1" fill="#10201f" />
      <rect x={x + 4} y={y + 4} width="1" height="1" fill="#10201f" />
      <rect x={x + 4} y={y + 5} width="1" height="1" fill="#10201f" />
      <rect x={x + 3} y={y + 6} width="3" height="1" fill="#10201f" />
      {/* it catches the light */}
      <rect x={x - 2} y={y + 3} width="1" height="1" fill="#ffd166" />
      <rect x={x + 10} y={y + 3} width="1" height="1" fill="#ffd166" />
    </>
  )
}

/** A pendant lamp: the room is not just a backdrop, it has a ceiling. */
function Lamp({ x }: { x: number }) {
  return (
    <>
      <rect x={x} y="0" width="1" height="2" fill="#0d4038" />
      <rect x={x - 2} y="2" width="5" height="1" fill="#10201f" />
      <rect x={x - 2} y="3" width="5" height="1" fill="#d97706" />
      <rect x={x - 1} y="4" width="3" height="1" fill="#ffd166" />
      <rect x={x} y="5" width="1" height="1" fill="#ffe9a8" />
    </>
  )
}

/** What each day's picture argues, in three words, for the caption. */
const SCENE_LABELS: Record<number, string> = {
  1: 'La course',
  2: 'La règle',
  3: 'Le nom',
  4: 'La preuve',
  5: 'Le refus',
  6: 'L’autre porte',
  7: 'Sans indice',
}

/**
 * Seven pictures, one per day: the same room, and what the day does to it —
 * the race, the rule that stops it, the name, the proof, the clean refusal,
 * the second door, then the page you write yourself.
 */
const SCENES: Record<number, () => ReactElement> = {
  // Two people, one thing, and the two reads that raced for it.
  1: () => (
    <>
      <Thing x={30} />
      <Figure x={10} color="#5aa79c" />
      <Figure x={48} color="#c9772f" />
      {/* two hands reaching for the same thing: the race */}
      <rect x="20" y="13" width="5" height="1" fill="#ffd166" />
      <rect x="25" y="12" width="1" height="3" fill="#ffd166" />
      <rect x="41" y="13" width="5" height="1" fill="#ffd166" />
      <rect x="41" y="12" width="1" height="3" fill="#ffd166" />
    </>
  ),
  // A wall between the two, with the thing on its side: the rule both cross.
  2: () => (
    <>
      {/* a wall with a cap and a base, not a floating slab */}
      <rect x="28" y="4" width="6" height="15" fill="#10201f" />
      <rect x="29" y="5" width="4" height="13" fill="#14524a" />
      <rect x="28" y="17" width="6" height="2" fill="#1b5a51" />
      <Thing x={39} />
      <Figure x={9} color="#5aa79c" />
      <Figure x={50} color="#c9772f" />
    </>
  ),
  // The ticket's label, hung over the thing it names.
  3: () => (
    <>
      <rect x="27" y="0" width="11" height="6" fill="#10201f" />
      <rect x="28" y="1" width="9" height="4" fill="#fff8e6" />
      <rect x="29" y="2" width="7" height="1" fill="#10201f" />
      <rect x="29" y="4" width="4" height="1" fill="#10201f" />
      <rect x="32" y="6" width="1" height="3" fill="#10201f" />
      <Thing x={30} />
      <Figure x={10} color="#5aa79c" />
      <Figure x={48} color="#c9772f" />
    </>
  ),
  // Two copies on the data, the second one refused.
  4: () => (
    <>
      <Thing x={22} />
      {/* the same slot, hollowed and barred: the second write was refused */}
      <rect x="35" y="17" width="11" height="2" fill="#1b5a51" />
      <rect x="36" y="16" width="9" height="1" fill="#2a6f64" />
      <rect x="36" y="9" width="9" height="7" fill="#10201f" />
      <rect x="37" y="10" width="7" height="5" fill="#062b27" />
      <rect x="36" y="12" width="9" height="1" fill="#d9534f" />
      <Figure x={6} color="#5aa79c" />
    </>
  ),
  // One granted, the other handed a clean refusal instead of a 500.
  5: () => (
    <>
      <Thing x={18} />
      <Figure x={4} color="#5aa79c" />
      {/* a real tick, above the thing that was granted */}
      <rect x="19" y="6" width="1" height="1" fill="#2f9e5f" />
      <rect x="20" y="7" width="1" height="1" fill="#2f9e5f" />
      <rect x="21" y="8" width="1" height="1" fill="#2f9e5f" />
      <rect x="22" y="7" width="1" height="1" fill="#2f9e5f" />
      <rect x="23" y="6" width="1" height="1" fill="#2f9e5f" />
      <rect x="24" y="5" width="1" height="1" fill="#2f9e5f" />
      <rect x="25" y="4" width="1" height="1" fill="#2f9e5f" />
      <rect x="40" y="8" width="8" height="6" fill="#10201f" />
      <rect x="41" y="9" width="6" height="4" fill="#fdecec" />
      <rect x="42" y="10" width="4" height="1" fill="#b91c1c" />
      <Figure x={52} color="#c9772f" />
    </>
  ),
  // The thing comes back through a door of its own.
  6: () => (
    <>
      <rect x="50" y="7" width="9" height="12" fill="#10201f" />
      <rect x="51" y="8" width="7" height="11" fill="#12463f" />
      {/* the threshold is lit: the thing has come back through this door */}
      <rect x="51" y="17" width="7" height="2" fill="#ffd166" />
      <rect x="56" y="13" width="1" height="2" fill="#ffd166" />
      <Thing x={26} />
      <Figure x={8} color="#5aa79c" />
      <Figure x={38} color="#c9772f" />
    </>
  ),
  // The page you write yourself, above the same room.
  7: () => (
    <>
      <rect x="24" y="0" width="16" height="8" fill="#10201f" />
      <rect x="25" y="1" width="14" height="6" fill="#fff8e6" />
      <rect x="27" y="2" width="10" height="1" fill="#5aa79c" />
      <rect x="27" y="4" width="10" height="1" fill="#10201f" />
      <Thing x={30} />
      <Figure x={10} color="#5aa79c" />
      <Figure x={48} color="#c9772f" />
    </>
  ),
}

function SceneCard({ where, thing, day }: { where: string; thing: string; day: number }) {
  const Scene = SCENES[day] ?? SCENES[1]
  const label = SCENE_LABELS[day] ?? SCENE_LABELS[1]
  return (
    <figure className="mt-2 border-2 border-[#10201f] bg-[#0a3833] p-1.5 shadow-[3px_3px_0_rgb(16_32_31/0.2)]">
      <svg
        viewBox="0 0 64 26"
        className="block h-auto w-full"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`Jour ${day}, ${label.toLowerCase()} : deux personnes et ${thing}`}
      >
        <rect width="64" height="26" fill="#0a3833" />
        <rect y="7" width="64" height="1" fill="#0d4038" />
        <rect y="12" width="64" height="1" fill="#0d4038" />
        <rect y="19" width="64" height="7" fill="#062b27" />
        <rect y="19" width="64" height="1" fill="#10201f" />
        <rect y="23" width="64" height="1" fill="#08332e" />
        <Lamp x={8} />
        <Lamp x={56} />
        <Scene />
      </svg>
      <figcaption className="mt-1.5 px-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-display text-[9px] tracking-[0.08em] text-white/70 uppercase">{where}</span>
          <span className="shrink-0 border-2 border-white/30 px-1 font-display text-[9px] text-[#ffd166] uppercase">
            {label} · J{day}
          </span>
        </div>
        <p className="mt-0.5 text-[11.5px] leading-[1.3] text-white/85">« {thing} »</p>
      </figcaption>
    </figure>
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
