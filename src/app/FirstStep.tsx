import { ArrowRight, Check, Sparkles } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { longDayLabel, type ISODate } from '../lib/dates'
import type { Quest } from '../lib/quest'
import { navigate } from '../lib/router'

// The first victory, before any card is written. Ninety seconds, one real
// gesture, no quiz: what the objectifs screen asks for is a win, not a setup.
// The evening's note is the point — "demain, refais-le sans lire" gives the
// player a reason to come back that a badge never does.

/** The standing first gesture, used until the player has done it once. */
export const FIRST_STEP_TEXT = 'Présente-toi à voix haute en trois phrases.'

export function FirstStepPanel({
  quest,
  today,
  onSaveQuest,
  reviewHref,
}: {
  quest: Quest
  today: ISODate
  onSaveQuest: (quest: Quest) => void
  /** The first notion with cards, or null while none exists. */
  reviewHref: string | null
}) {
  const step = quest.firstSteps[quest.firstSteps.length - 1]
  const text = step?.text ?? FIRST_STEP_TEXT
  const doneToday = step?.date === today
  const days = quest.firstSteps.length
  const [open, setOpen] = useState(false)
  const [finished, setFinished] = useState(false)

  const start = () => {
    setFinished(false)
    setOpen(true)
  }
  const close = () => {
    setOpen(false)
    setFinished(false)
  }
  // One entry per day: the act it writes is what moves the world, and keeping
  // yesterday's entries keeps yesterday's act on the map.
  const complete = () => {
    onSaveQuest({ ...quest, firstSteps: [...quest.firstSteps.filter((it) => it.date !== today), { date: today, text }] })
    setFinished(true)
  }
  const review = () => {
    if (!reviewHref) return
    close()
    navigate(reviewHref)
  }

  return (
    <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[11px] leading-[1.8]">PREMIER PAS</h2>
        <span className="border-2 border-[#10201f]/20 px-1.5 py-0.5 font-display text-[9px] tracking-[0.06em] text-ink-soft">90 SECONDES</span>
      </div>

      {step ? (
        <>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-[14px] font-semibold">
            <Check className="size-4 text-[#166534]" aria-hidden />
            {doneToday ? 'Fait aujourd’hui' : `Fait ${longDayLabel(step.date)}`}
            <span className="font-normal text-ink-soft">· {days} jour{days > 1 ? 's' : ''} de pratique</span>
          </p>
          <p className="mt-2 border-2 border-[#10201f]/15 bg-[#fff8e6] px-3 py-2.5 text-[15px] leading-[1.35] font-semibold">{text}</p>
          <p className="mt-2 text-[13.5px] leading-[1.45] text-ink-soft">
            {doneToday ? (
              <>
                <span className="font-semibold text-teal-900">Demain, refais-le sans lire.</span> Même geste, les yeux levés : c’est là que tu verras
                si ça tient.
              </>
            ) : (
              'Le lendemain est passé : refais-le sans lire, puis une troisième fois dans la semaine.'
            )}
          </p>
        </>
      ) : (
        <>
          <p className="mt-2 max-w-[54ch] text-[13px] text-ink-soft">
            Pas de quiz, pas de carte à écrire. Une action réelle, tout de suite, en quatre-vingt-dix secondes.
          </p>
          <p className="mt-2 border-2 border-[#10201f]/15 bg-[#fff8e6] px-3 py-2.5 text-[15px] leading-[1.35] font-semibold">{text}</p>
        </>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Button onClick={start} className="sm:flex-1">
          <Sparkles aria-hidden />
          {step ? 'Refaire mon premier pas' : 'Faire mon premier pas'}
        </Button>
        <Button variant="secondary" onClick={review} disabled={!reviewHref} className="sm:flex-1">
          Réviser une carte
          <ArrowRight aria-hidden />
        </Button>
      </div>
      {!reviewHref && (
        <p className="mt-2 text-[12px] text-ink-soft">Aucune carte à réviser encore : écris-en une dans une quête, elle apparaîtra ici.</p>
      )}

      <Dialog
        open={open}
        onClose={close}
        title={finished ? 'Ton premier pas est fait' : 'Ton premier pas'}
        description={finished ? undefined : 'Quatre-vingt-dix secondes, à voix haute, sans rien écrire.'}
        width={500}
        footer={
          finished ? (
            <>
              <Button onClick={close}>Retour au monde</Button>
              {reviewHref && (
                <Button variant="secondary" onClick={review}>
                  Réviser une carte
                </Button>
              )}
            </>
          ) : (
            <>
              <Button onClick={complete}>
                <Check aria-hidden />
                C’est fait
              </Button>
              <Button variant="secondary" onClick={close}>
                Plus tard
              </Button>
            </>
          )
        }
      >
        {finished ? (
          <div className="pb-2">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#166534]">
              <Check className="size-4" aria-hidden />
              Ce que tu viens d’accomplir
            </p>
            <p className="mt-2 border-2 border-[#10201f]/15 bg-[#fff8e6] px-3 py-2.5 text-[15px] leading-[1.35] font-semibold">{text}</p>
            <div className="mt-4 border-2 border-[#10201f]/15 bg-[#eef6f5] px-3 py-3">
              <p className="font-display text-[9px] tracking-[0.1em] text-teal-900 uppercase">La suite</p>
              <p className="mt-1 text-[15px] leading-[1.35] font-semibold">Demain, refais-le sans lire.</p>
              <p className="mt-1 text-[13px] leading-[1.45] text-ink-soft">
                Tu ne coches rien, tu ne récites pas : tu parles. Si ça sort sans le texte sous les yeux, c’est gagné pour de vrai.
              </p>
            </div>
          </div>
        ) : (
          <div className="pb-2">
            <p className="text-[13px] text-ink-soft">Dis-le à voix haute, maintenant. Personne ne t’écoute : c’est justement le but.</p>
            <p className="mt-3 border-2 border-[#10201f] bg-[#fff8e6] px-4 py-5 text-[20px] leading-[1.4] font-semibold">{text}</p>
            <p className="mt-3 text-[12.5px] leading-[1.5] text-ink-soft">
              Une phrase sur qui tu es, une sur ce que tu veux, une sur ce que tu fais aujourd’hui. Hésiter fait partie du geste — tu le refais
              demain.
            </p>
          </div>
        )}
      </Dialog>
    </section>
  )
}
