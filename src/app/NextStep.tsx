import { ArrowRight, Check, Compass, Pause, PencilLine } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, Input } from '../components/Field'
import type { ISODate } from '../lib/dates'
import { currentStep, saveGoal, SITUATIONS, suggestStep, withAcceptedStep, withAttempt, withSituation } from '../lib/parcours'
import { domainOf, type Goal, type Quest } from '../lib/quest'
import { Link } from '../lib/router'
import { playSound } from '../lib/sound'

export function NextStepPanel({
  quest, goal, today, onSaveQuest, questHref, reviewHref, onCreate,
}: {
  quest: Quest
  onCreate: () => void
  goal?: Goal
  today: ISODate
  onSaveQuest: (quest: Quest) => void
  questHref: string | null
  reviewHref: string | null
}) {
  const [situation, setSituation] = useState<string | null>(null)
  const [own, setOwn] = useState<string | null>(null)
  const [skipped, setSkipped] = useState(false)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState<Goal | null>(null)
  const reachQuests = () => document.getElementById('quetes')?.scrollIntoView({ block: 'start' })

  if (!goal) {
    const paused = quest.goals.find((it) => it.status === 'paused')
    return (
      <section id="pas" className="step-landscape">
        <div className="step-content">
          <h2>{paused ? 'Envie de reprendre ?' : 'Quelle sera ta prochaine quête ?'}</h2>
          {paused && <p>« {paused.title} » est en pause. Tu peux reprendre à ton rythme.</p>}
          <div className="step-buttons">
            {paused && (
              <button className="trail-cta" onClick={() => {
                onSaveQuest(saveGoal({ ...quest, focusGoalId: paused.id }, { ...paused, status: 'active', closedAt: null }))
              }}>Reprendre <ArrowRight size={18} aria-hidden /></button>
            )}
            <button className="step-alt" onClick={onCreate}>Nouvelle quête</button>
          </div>
        </div>
      </section>
    )
  }

  // Old plans can have a manually entered action without a situation or a nextStep.
  const active = goal.nextStep || !goal.nextAction ? goal : withAcceptedStep(goal, goal.nextAction, 'own')
  const step = currentStep(active)
  const accepted = !!active.nextStep
  const achieved = goal.attempts.filter((attempt) => attempt.outcome === 'worked').length
  const last = goal.attempts.at(-1)
  const update = (next: Goal) => onSaveQuest(saveGoal({ ...quest, focusGoalId: next.id }, next))
  const record = (outcome: 'worked' | 'not-yet') => {
    const { goal: next, attempt } = withAttempt(active, today, note, outcome)
    const result = { ...next, nextAction: goal.nextAction === attempt.gesture ? '' : goal.nextAction }
    const firstSteps = outcome === 'worked'
      ? [...quest.firstSteps.filter((it) => it.date !== today), { date: today, text: attempt.gesture }]
      : quest.firstSteps
    onSaveQuest(saveGoal({ ...quest, focusGoalId: goal.id, firstSteps }, result))
    setSaved(result)
    playSound(outcome === 'worked' ? 'right' : 'click')
  }

  const editing = situation !== null || (!goal.situation && !accepted && !goal.attempts.length)
  return (
    <section id="pas" className="step-landscape">
      <div className="step-content">
        <div className="step-goal">
          <Compass aria-hidden size={19} />
          {questHref && <Link href={questHref}>{goal.title}</Link>}
          <span>{domainOf(goal.domainId).name}</span>
        </div>
        {editing ? (
          <form onSubmit={(event) => {
            event.preventDefault()
            if (!situation?.trim()) return
            update(withSituation(active, situation))
            setSituation(null)
            playSound('step')
          }}>
            <h2>Dans quelle situation veux‑tu que ça change ?</h2>
            <label className="trail-field mt-4">
              <span className="sr-only">Ta situation</span>
              <textarea rows={2} value={situation ?? ''} maxLength={90} placeholder="Décris un moment précis…"
                onChange={(event) => setSituation(event.target.value)} />
            </label>
            <div className="situations">
              {SITUATIONS[goal.domainId]?.map((s) => (
                <button key={s} type="button" onClick={() => setSituation(s)} aria-pressed={situation === s}>{s}</button>
              ))}
            </div>
            <div className="step-buttons">
              <button type="submit" className="trail-cta" disabled={!situation?.trim()}>{accepted ? 'Enregistrer' : 'Voir le geste'}</button>
              {(goal.situation || accepted || goal.attempts.length > 0) && <button type="button" className="step-alt" onClick={() => setSituation(null)}>Annuler</button>}
            </div>
          </form>
        ) : own !== null ? (
          <form className="step-edit" onSubmit={(event) => {
            event.preventDefault()
            if (!own.trim()) return
            update(withAcceptedStep({ ...goal, nextAction: '' }, own, 'own'))
            setOwn(null)
            playSound('step')
          }}>
            <label>Ton prochain pas
              <textarea autoFocus rows={3} maxLength={160} value={own} onChange={(event) => setOwn(event.target.value)} />
            </label>
            <div className="step-buttons">
              <button type="submit" className="trail-cta" disabled={!own.trim()}>Garder ce pas</button>
              <button type="button" className="step-alt" onClick={() => setOwn(null)}>Annuler</button>
            </div>
          </form>
        ) : (
          <>
            <h2>{skipped ? 'On reprend quand tu veux.' : step.text}</h2>
            {!skipped && step.why && <p>{step.why}</p>}
            {skipped && <p>Tu gardes ta quête et tout ce que tu as appris.</p>}
            <div className="step-buttons">
              {accepted ? (
                <button className="trail-cta" onClick={() => { setSaved(null); setNote(''); setOpen(true) }}>
                  <Check size={20} aria-hidden />Faire le point
                </button>
              ) : skipped ? (
                <button className="trail-cta" onClick={() => setSkipped(false)}>Revoir la proposition</button>
              ) : (
                <button className="trail-cta" onClick={() => {
                  update(withAcceptedStep(goal, step.text, 'suggested'))
                  playSound('step')
                }}>Choisir ce pas <ArrowRight size={18} aria-hidden /></button>
              )}
              {!skipped && <button className="step-alt" onClick={() => setOwn(step.text)}>
                <PencilLine size={16} aria-hidden />Adapter
              </button>}
              {!accepted && !skipped && <button className="step-skip" onClick={() => setSkipped(true)}>Passer</button>}
            </div>
            <div className="step-meta">
              {questHref && <Link href={questHref}>Ouvrir ma quête</Link>}
              {achieved > 0 && <span>{achieved} geste{achieved > 1 ? 's' : ''} réussi{achieved > 1 ? 's' : ''}</span>}
              <button onClick={() => { setSituation(goal.situation); setSkipped(false) }}>
                {goal.situation ? 'Changer la situation' : 'Préciser la situation'}
              </button>
              {reviewHref && <Link href={reviewHref}>Rejouer une carte</Link>}
            </div>
          </>
        )}
      </div>
      {last && (
        <div className="last-point">
          <strong>{last.date === today ? 'Aujourd’hui' : 'Dernier bilan'} · {last.outcome === 'worked' ? 'Geste réussi' : 'À réessayer'}</strong>
          <p>{last.note || last.gesture}</p>
        </div>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} width={530}
        title={saved ? 'Ton bilan' : 'Comment ça s’est passé ?'}
        footer={saved ? (
          <>
            <Button onClick={() => setOpen(false)}>Continuer <ArrowRight aria-hidden /></Button>
            <Button variant="secondary" onClick={() => {
              setOpen(false)
              update({ ...saved, status: 'paused', closedAt: today })
            }}><Pause aria-hidden />Mettre en pause</Button>
            {quest.blocks.includes('quetes') && (
              <Button variant="secondary" onClick={() => { setOpen(false); reachQuests() }}>Changer de quête</Button>
            )}
          </>
        ) : (
          <>
            <Button onClick={() => record('worked')}>Ça a marché</Button>
            <Button variant="secondary" onClick={() => record('not-yet')}>Pas encore</Button>
          </>
        )}
      >
        {saved ? (
          <div role="status" className="pb-4">
            <p className="font-bold">{saved.attempts.at(-1)?.outcome === 'worked'
              ? 'Geste réussi. Tu peux passer à la suite.'
              : 'Tu n’as pas encore obtenu le résultat voulu. Essayons un geste plus court.'}</p>
            {note.trim() && <p className="mt-2 wrap-anywhere">{note}</p>}
            <p className="mt-4 text-sm font-bold text-teal-900">Proposition pour la suite</p>
            <p className="mt-1">{suggestStep(saved).text}</p>
          </div>
        ) : (
          <div className="pb-4">
            <p className="mb-4 text-[17px] font-bold wrap-anywhere">{step.text}</p>
            <Field label="Ce que je retiens" hint="facultatif">
              <Input value={note} maxLength={200} data-autofocus placeholder="Un détail qui m’a aidé ou freiné…" onChange={(event) => setNote(event.target.value)} />
            </Field>
          </div>
        )}
      </Dialog>
    </section>
  )
}
