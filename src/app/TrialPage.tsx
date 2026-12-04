import { ArrowLeft, Check, Cloud, Compass, Sparkles, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button } from '../components/Button'
import { Field, Input } from '../components/Field'
import { IconButton } from '../components/IconButton'
import { subjectIcons, type Item, type LogEntry } from '../data'
import { ATTRIBUTES } from '../lib/attributes'
import { cx } from '../lib/cx'
import { longDayLabel } from '../lib/dates'
import {
  applyPlay,
  makeCard,
  minutesForRun,
  pickRunCards,
  PLAYERS_PER_RUN,
  type Card,
  type Goal,
  type PlayOutcome,
  type Quest,
} from '../lib/quest'
import { Link, navigate } from '../lib/router'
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
  const [stage, setStage] = useState<Stage>({ kind: 'prep' })
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')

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

  if (stage.kind === 'quiz') {
    return <Quiz notion={notion} zone={zone} stage={stage} onReveal={() => setStage({ ...stage, revealed: true })} onAnswer={answerCard} />
  }

  if (stage.kind === 'result') {
    return (
      <Result
        stage={stage}
        notion={notion}
        zone={zone}
        onReplay={() => setStage({ kind: 'prep' })}
      />
    )
  }

  const runSize = Math.min(notion.cards.length, PLAYERS_PER_RUN)

  return (
    <PageShell>
      <TrialHeader notion={notion} zone={zone} goal={goal} />

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[11px] leading-[1.8]">LES CARTES</h2>
            <span className="text-[12px] text-ink-soft">{notion.cards.length} carte{notion.cards.length > 1 ? 's' : ''}</span>
          </div>
          <p className="mt-2 text-[13px] text-ink-soft">
            {goal
              ? 'Une carte = un pas vers ton objectif : une question, sa réponse, écrites par toi. Sans carte, la quête reste fermée.'
              : 'Une carte = une question et sa réponse, écrites par toi. Sans carte, la notion reste fermée.'}
          </p>

          {notion.cards.length === 0 ? (
            <p className="mt-4 border-2 border-dashed border-[#10201f]/30 px-3 py-4 text-[13px] text-ink-soft">
              Aucune carte pour l’instant. Écris la première ci-dessous — une phrase par case suffit.
            </p>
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

        <aside className="grid gap-5">
          <section className="on-light border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
            <h2 className="font-display text-[11px] leading-[1.8]">LANCER L’ÉPREUVE</h2>
            <p className="mt-2 text-[13px] text-ink-soft">
              {runSize === 0
                ? 'Il faut au moins une carte.'
                : `${runSize} carte${runSize > 1 ? 's' : ''} · environ ${minutesForRun(runSize)} min`}
            </p>
            <Button className="mt-4 w-full" onClick={start} disabled={runSize === 0}>
              Commencer
            </Button>
            <ul className="mt-4 grid gap-1.5 border-t-2 border-line pt-3 text-[12.5px] text-ink-soft">
              <li>Cinq cartes au plus par passage.</li>
              <li>Trois sur cinq suffisent à faire avancer la quête.</li>
              <li>Un échec la rendort, mais rapporte de la constance.</li>
              <li>Rien n’est écrit avant la dernière réponse.</li>
            </ul>
          </section>

          <section className="on-light border-2 border-[#10201f] bg-[#fff4e5] p-5 text-ink shadow-card">
            <h2 className="text-[12px] font-semibold tracking-[0.08em] text-[#c2410c] uppercase">L’état de la quête</h2>
            <p className="mt-2 font-display text-[11px] text-[#c2410c]">{STATE_LABEL[notion.state]}</p>
            <p className="mt-2 text-[13px] text-ink-soft">
              Intervalle {fr(Math.max(1, notion.interval))} jour{Math.max(1, notion.interval) > 1 ? 's' : ''}
              {notion.due ? ` · à revoir le ${longDayLabel(notion.due)}` : ''}.
            </p>
            <p className="mt-2 text-[12.5px] text-ink-soft">
              {notion.state === 'fog'
                ? 'Une réussite la sortira du brouillard et rendra de l’Audace.'
                : 'Une réussite allonge l’intervalle ; un échec ramène la tuile au brouillard.'}
            </p>
          </section>
        </aside>
      </div>
    </PageShell>
  )
}

function TrialHeader({ notion, zone, goal }: { notion: Notion; zone: Zone; goal?: Goal }) {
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
      <p className="mt-2 text-[14px] text-white/85">
        {STATE_LABEL[notion.state]} · {notion.acts} acte{notion.acts > 1 ? 's' : ''} · {notion.cards.length} carte
        {notion.cards.length > 1 ? 's' : ''}
      </p>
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
              <p className="mt-5 text-[13px] text-ink-soft">Tenait-elle, sans regarder ? Sois honnête : c’est le seul juge.</p>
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

        <p className="mt-4 text-center text-[12.5px] text-white/75">Rien ne s’écrit tant que l’épreuve n’est pas finie.</p>
      </div>
    </PageShell>
  )
}

function Result({ stage, notion, zone, onReplay }: {
  stage: Extract<Stage, { kind: 'result' }>
  notion: Notion
  zone: Zone
  onReplay: () => void
}) {
  const { outcome, before, after } = stage
  const play = outcome.play
  const target = after.zones.flatMap((z) => z.notions).find((n) => n.id === notion.id)
  const state = target?.state ?? outcome.memory.state
  const mastered = state === 'mastered'
  const panel = outcome.won ? (mastered ? '#ffd166' : '#eeebfb') : '#fdecec'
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
                {outcome.won ? (mastered ? 'LA QUÊTE S’ALLUME' : 'LA QUÊTE AVANCE') : 'LA QUÊTE SE RENDORT'}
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
          <p className="mt-2 text-[15px]">
            {outcome.won
              ? `La notion tient maintenant ${fr(outcome.memory.interval)} jour${outcome.memory.interval > 1 ? 's' : ''}.`
              : 'Ce qui était su s’efface : la quête retourne au brouillard, et reste jouable.'}
          </p>
          <p className="mt-1 text-[13px] text-ink-soft">
            État : {STATE_LABEL[state]} · intervalle {fr(outcome.memory.interval)} j
            {target?.due ? ` · prochaine rencontre le ${longDayLabel(target.due)}` : ''}.
          </p>
        </section>

        <section className="on-light mt-5 border-2 border-[#10201f] bg-card p-5 text-ink shadow-card">
          <h2 className="font-display text-[11px] leading-[1.8]">CE QUE L’ÉPREUVE A CHANGÉ</h2>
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
            <p className="mt-3 border-t-2 border-line pt-3 text-[12.5px] text-ink-soft">
              Audace +{outcome.audace} : {outcome.audace === 6 ? 'première attaque de cette notion.' : 'le brouillard attaqué de nouveau.'}
            </p>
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
