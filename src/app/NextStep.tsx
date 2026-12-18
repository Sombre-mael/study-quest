import { ArrowRight, Check, Pause, Sparkles } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, Input } from '../components/Field'
import type { ISODate } from '../lib/dates'
import {
  currentStep,
  saveGoal,
  SITUATIONS,
  suggestStep,
  withAcceptedStep,
  withAttempt,
  withSituation,
  withoutStep,
} from '../lib/parcours'
import { domainOf, isOpenGoal, type Goal, type Quest } from '../lib/quest'
import { Link } from '../lib/router'
import { playSound } from '../lib/sound'

// The path, in one block and always first: the gesture the person accepted,
// why it helps, then a point on what really happened. The app suggests; it never
// decides. Passing, rewriting and pausing all cost nothing.

/** Where the person is in the loop. */
type Stage = 'do' | 'point' | 'result'

export function NextStepPanel({
  quest,
  today,
  onSaveQuest,
  questHref,
  reviewHref,
}: {
  quest: Quest
  today: ISODate
  onSaveQuest: (quest: Quest) => void
  /** The open quest's épreuve, or null. */
  questHref: string | null
  /** The first notion with cards, or null while none exists. */
  reviewHref: string | null
}) {
  const goal = quest.goals.find(isOpenGoal) ?? null
  const [draftSituation, setDraftSituation] = useState('')
  const [editingSituation, setEditingSituation] = useState(false)
  const [own, setOwn] = useState<string | null>(null)
  const [skipped, setSkipped] = useState(false)
  const [open, setOpen] = useState(false)
  const [stage, setStage] = useState<Stage>('do')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState<Goal | null>(null)

  if (!goal) {
    return (
      <section id="pas" className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
        <h2 className="font-display text-[11px] leading-[1.8]">PROCHAIN PAS</h2>
        <p className="mt-2 text-[13.5px] leading-[1.45] text-ink-soft">
          Aucune quête en cours. Écris une chose que tu veux devenir, puis un seul petit pas : c’est tout ce que l’app demande pour commencer.
        </p>
        <button
          type="button"
          onClick={() => document.getElementById('quetes')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="mt-3 inline-flex min-h-9 items-center gap-1 text-[12.5px] font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
        >
          Écrire mon objectif
          <ArrowRight className="size-4" aria-hidden />
        </button>
      </section>
    )
  }

  const update = (next: Goal) => onSaveQuest(saveGoal(quest, next))
  const step = currentStep(goal)
  const accepted = goal.nextStep !== null
  const proposed = suggestStep(goal)
  const dayPoints = goal.attempts.filter((attempt) => attempt.date === today)
  const domain = domainOf(goal.domainId)

  // Step 2 of the path: one piece of context, nothing more.
  if (!goal.situation || editingSituation) {
    return (
      <section id="pas" className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[11px] leading-[1.8]">TON PROCHAIN PAS</h2>
          <span className="border-2 border-[#10201f]/20 px-1.5 py-0.5 font-display text-[9px] tracking-[0.06em] text-ink-soft">{domain.name.toUpperCase()}</span>
        </div>
        <p className="mt-2 text-[13.5px] leading-[1.45] text-ink-soft">
          Ta quête : <span className="font-semibold text-ink">{goal.title}</span>
        </p>
        <Field label="Dans quelle situation veux-tu que ça change ?" hint="une ligne">
          <Input
            value={draftSituation}
            maxLength={90}
            placeholder="En réunion, quand je dois prendre la parole"
            onChange={(event) => setDraftSituation(event.target.value)}
          />
        </Field>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {(SITUATIONS[goal.domainId] ?? []).map((situation) => (
            <li key={situation}>
              <button
                type="button"
                onClick={() => {
                  setDraftSituation(situation)
                  playSound('click')
                }}
                className="min-h-9 border-2 border-[#10201f]/25 bg-white px-2.5 text-[12px] text-ink hover:border-[#10201f]"
              >
                {situation}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            disabled={!draftSituation.trim()}
            onClick={() => {
              update(withSituation(goal, draftSituation))
              setDraftSituation('')
              setEditingSituation(false)
              playSound('step')
            }}
          >
            <Sparkles aria-hidden />
            Voir le geste
          </Button>
          {editingSituation && (
            <Button variant="secondary" onClick={() => setEditingSituation(false)}>
              Annuler
            </Button>
          )}
        </div>
        <p className="mt-3 text-[12px] leading-[1.4] text-ink-soft">
          L’app en déduit un geste court et te dit en quoi il aide. Tu peux l’essayer, l’écrire autrement, ou passer : rien ne se perd.
        </p>
      </section>
    )
  }

  const openDialog = () => {
    setStage('do')
    setNote('')
    setSaved(null)
    setOpen(true)
    playSound('click')
  }

  const record = (outcome: 'worked' | 'not-yet') => {
    const { goal: next, attempt } = withAttempt(goal, today, note, outcome)
    const withHistory =
      outcome === 'worked'
        ? { ...next, firstSteps: [...quest.firstSteps.filter((it) => it.date !== today), { date: today, text: attempt.gesture }] }
        : next
    onSaveQuest(saveGoal(quest, withHistory))
    setSaved(withHistory)
    setStage('result')
    playSound(outcome === 'worked' ? 'right' : 'click')
  }

  return (
    <section id="pas" className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[11px] leading-[1.8]">TON PROCHAIN PAS</h2>
        <span className="border-2 border-[#10201f]/20 px-1.5 py-0.5 font-display text-[9px] tracking-[0.06em] text-ink-soft">{domain.name.toUpperCase()}</span>
      </div>
      <p className="mt-2 text-[13.5px] leading-[1.45] text-ink-soft">
        Ta quête : <span className="font-semibold text-ink">{goal.title}</span>
      </p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[12px] text-ink-soft">
        <span>Situation : « {goal.situation} »</span>
        <button
          type="button"
          onClick={() => {
            setDraftSituation(goal.situation)
            setEditingSituation(true)
          }}
          className="min-h-8 font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4"
        >
          Changer
        </button>
      </p>

      <p className="mt-3 border-2 border-[#10201f]/15 bg-[#fff8e6] px-3 py-3 text-[16px] leading-[1.35] font-semibold">{step.text}</p>
      {step.why ? (
        <p className="mt-2 text-[13px] leading-[1.45] text-ink-soft">
          <span className="font-semibold text-ink">Pourquoi ça aide : </span>
          {step.why}
        </p>
      ) : (
        <p className="mt-2 text-[13px] leading-[1.45] text-ink-soft">Ce geste est le tien. L’app ne juge pas sa valeur : elle te demande seulement ce qui s’est passé.</p>
      )}

      {own !== null ? (
        <div className="mt-3">
          <Field label="Écris ton geste" hint="court, pour aujourd’hui">
            <Input value={own} maxLength={160} placeholder="Dire bonjour en premier, une fois" onChange={(event) => setOwn(event.target.value)} />
          </Field>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              disabled={!own.trim()}
              onClick={() => {
                update(withAcceptedStep(goal, own, 'own'))
                setOwn(null)
                playSound('step')
              }}
            >
              Garder ce pas
            </Button>
            <Button variant="secondary" onClick={() => setOwn(null)}>
              Annuler
            </Button>
          </div>
        </div>
      ) : accepted ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
          <Button onClick={openDialog}>
            <Check aria-hidden />
            Je l’ai fait
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setOwn(step.text)
            }}
          >
            Changer
          </Button>
        </div>
      ) : skipped ? (
        <div className="mt-4">
          <p className="text-[13px] text-ink-soft">Pas aujourd’hui. Ta quête et ce que tu as déjà appris restent là.</p>
          <Button variant="secondary" className="mt-2" onClick={() => setSkipped(false)}>
            Revoir le pas
          </Button>
        </div>
      ) : (
        <div className="mt-4 grid gap-2">
          <p className="font-display text-[9px] tracking-[0.08em] text-ink-soft uppercase">Proposition · tu peux l’écrire autrement</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              onClick={() => {
                update(withAcceptedStep(goal, proposed.text, 'suggested'))
                playSound('step')
              }}
            >
              C’est mon pas
            </Button>
            <Button variant="secondary" onClick={() => setOwn('')}>
              J’écris le mien
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                update(withoutStep(goal))
                setSkipped(true)
                playSound('click')
              }}
            >
              Passer
            </Button>
          </div>
        </div>
      )}

      {dayPoints.length > 0 ? (
        <div className="mt-4 border-t-2 border-line pt-3">
          <p className="font-display text-[9px] tracking-[0.08em] text-ink-soft uppercase">Le point d’aujourd’hui</p>
          {dayPoints.map((attempt) => (
            <p key={attempt.id} className="mt-1.5 text-[13px] leading-[1.4]">
              <span className={attempt.outcome === 'worked' ? 'font-semibold text-[#166534]' : 'font-semibold text-[#8a5a12]'}>
                {attempt.outcome === 'worked' ? 'Acquis' : 'Pas encore'}
              </span>
              {attempt.note ? ` · ${attempt.note}` : ''}
            </p>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t-2 border-line pt-3 text-[12px] text-ink-soft">
        <span>
          {goal.attempts.filter((attempt) => attempt.outcome === 'worked').length} pas tenu
          {goal.attempts.filter((attempt) => attempt.outcome === 'worked').length > 1 ? 's' : ''}
        </span>
        {questHref && (
          <Link href={questHref} className="inline-flex min-h-9 items-center gap-1 font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4">
            Ouvrir ma quête
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
        {reviewHref && (
          <Link href={reviewHref} className="inline-flex min-h-9 items-center gap-1 font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4">
            Rejouer une carte
          </Link>
        )}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={stage === 'result' ? (saved?.attempts[saved.attempts.length - 1]?.outcome === 'worked' ? 'Ce qui est acquis' : 'Un point honnête') : 'Ton pas du jour'}
        description={stage === 'do' ? 'Un geste court, à faire maintenant. Personne ne te regarde.' : stage === 'point' ? 'Une phrase suffit. Ce que tu dis reste sur ton appareil.' : undefined}
        width={520}
        footer={
          stage === 'do' ? (
            <>
              <Button
                onClick={() => {
                  setStage('point')
                  playSound('click')
                }}
              >
                <Check aria-hidden />
                Je l’ai fait
              </Button>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Pas maintenant
              </Button>
            </>
          ) : stage === 'point' ? (
            <>
              <Button onClick={() => record('worked')}>Ça a marché</Button>
              <Button variant="secondary" onClick={() => record('not-yet')}>
                Pas encore
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => setOpen(false)}>
                Continuer
                <ArrowRight aria-hidden />
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  if (saved) update({ ...saved, status: 'paused', closedAt: today })
                  setOpen(false)
                }}
              >
                <Pause aria-hidden />
                Mettre en pause
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setOpen(false)
                  document.getElementById('quetes')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
              >
                Changer de quête
              </Button>
            </>
          )
        }
      >
        <div className="pb-2">
          {stage === 'do' && (
            <>
              <p className="text-[13px] leading-[1.45] text-ink-soft">Situation : « {goal.situation} »</p>
              <p className="mt-3 border-2 border-[#10201f] bg-[#fff8e6] px-4 py-5 text-[20px] leading-[1.4] font-semibold">{step.text}</p>
              {step.why && <p className="mt-3 text-[13px] leading-[1.5] text-ink-soft">{step.why}</p>}
            </>
          )}
          {stage === 'point' && (
            <Field label="Qu’est-ce qui s’est réellement passé ?" hint="une phrase, même maladroite">
              <Input
                value={note}
                maxLength={200}
                data-autofocus
                placeholder="J’ai parlé en premier, mais je me suis perdu au milieu."
                onChange={(event) => setNote(event.target.value)}
              />
            </Field>
          )}
          {stage === 'result' && saved && (
            <Result outcome={saved.attempts[saved.attempts.length - 1]?.outcome ?? 'worked'} gesture={saved.attempts[saved.attempts.length - 1]?.gesture ?? ''} next={suggestStep(saved).text} />
          )}
        </div>
      </Dialog>
    </section>
  )
}

/**
 * The point, said plainly. A gesture that worked keeps its gain and opens the
 * next size; one that did not says so without a verdict, and changes the method.
 */
function Result({ outcome, gesture, next }: { outcome: 'worked' | 'not-yet'; gesture: string; next: string }) {
  return (
    <div>
      {outcome === 'worked' ? (
        <>
          <p className="flex items-center gap-2 text-[13px] font-semibold text-[#166534]">
            <Check className="size-4" aria-hidden />
            Ce que tu viens d’accomplir
          </p>
          <p className="mt-2 border-2 border-[#10201f]/15 bg-[#fff8e6] px-3 py-2.5 text-[15px] leading-[1.35] font-semibold">{gesture}</p>
          <p className="mt-2 text-[13px] leading-[1.45] text-ink-soft">C’est gardé. Le prochain pas sera un peu plus grand, ou le même un autre jour.</p>
        </>
      ) : (
        <>
          <p className="text-[15px] leading-[1.4] font-semibold">Ce pas n’a pas atteint le résultat.</p>
          <p className="mt-2 text-[13.5px] leading-[1.45] text-ink-soft">
            Ce n’est pas ton objectif qui change, c’est la méthode. Ce que tu as appris reste écrit, et le prochain geste est plus petit — donc plus facile à tenir.
          </p>
        </>
      )}
      <div className="mt-4 border-2 border-[#10201f]/15 bg-[#eef6f5] px-3 py-3">
        <p className="font-display text-[9px] tracking-[0.1em] text-teal-900 uppercase">La suite proposée</p>
        <p className="mt-1 text-[15px] leading-[1.35] font-semibold">{next}</p>
        <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-soft">Rien n’est décidé : tu la prendras, tu l’écriras autrement, ou tu passeras.</p>
      </div>
    </div>
  )
}
