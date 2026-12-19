import { ArrowLeft, ArrowRight, Check, ChevronDown, Feather, LockKeyhole, Shuffle, Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'

import { subjectIcons } from '../data'
import { SITUATIONS, withAcceptedStep, withSituation } from '../lib/parcours'
import { domainOf, LIFE_DOMAINS, makeGoal, type Goal, type LifeDomainId } from '../lib/quest'
import { playSound } from '../lib/sound'

const ideas: { image: string; domain: LifeDomainId; titles: string[] }[] = [
  { image: 'parole', domain: 'metier', titles: ['Oser parler en public', 'Garder mon sang-froid', 'Devenir plus éloquent'] },
  { image: 'sentier', domain: 'corps', titles: ['Bouger chaque jour', 'Marcher plus souvent', 'Retrouver mon énergie'] },
  { image: 'livre', domain: 'esprit', titles: ['Apprendre une langue', 'Préparer un examen', 'Mieux expliquer mes idées'] },
  { image: 'atelier', domain: 'creation', titles: ['Finir un projet créatif', 'Dessiner plus souvent', 'Terminer mon animation'] },
]

export function FirstQuest({ today, onCreate, onCancel }: {
  today: string
  onCreate: (goal: Goal) => void
  onCancel?: () => void
}) {
  const [title, setTitle] = useState('')
  const [round, setRound] = useState(0)
  const [domain, setDomain] = useState<LifeDomainId>('esprit')
  const [context, setContext] = useState(false)
  const [identity, setIdentity] = useState('')
  const [action, setAction] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [situation, setSituation] = useState('')
  const goalInput = useRef<HTMLInputElement>(null)
  const situationInput = useRef<HTMLTextAreaElement>(null)

  function changePage(next: boolean) {
    setContext(next)
    window.scrollTo({ top: 0 })
    requestAnimationFrame(() => (next ? situationInput : goalInput).current?.focus({ preventScroll: true }))
  }

  if (context) {
    const development = /développ|developp|programm|codeur|coder|informatique/i.test(title)
    const examples = development && ['esprit', 'metier', 'creation'].includes(domain)
      ? ['Créer une appli mobile, 20 minutes par jour', 'Apprendre le backend le samedi']
      : SITUATIONS[domain] ?? []
    return (
      <section className="expedition start-context">
        <form className="trail-wrap" onSubmit={(event) => {
          event.preventDefault()
          if (!title.trim() || !situation.trim()) return
          const goal = withSituation(makeGoal({
            title, domainId: domain, date: today, identity, targetDate: targetDate || null,
          }), situation)
          onCreate(action.trim() ? withAcceptedStep(goal, action, 'own') : goal)
          playSound('step')
        }}>
          <div className="scene-copy">
            <button className="trail-back" type="button" onClick={() => changePage(false)}>
              <ArrowLeft aria-hidden size={17} /> {title}
            </button>
            <h1>Dans quelle situation veux‑tu que ça change ?</h1>
            <div className="domain-options" role="group" aria-label="Domaine de vie">
              {LIFE_DOMAINS.map(({ id, name, icon }) => {
                const Icon = subjectIcons[icon]
                return (
                  <button key={id} type="button" title={domainOf(id).purpose} aria-pressed={domain === id}
                    onClick={() => {
                      if (domain !== id && examples.includes(situation)) setSituation('')
                      setDomain(id)
                    }}>
                    <Icon aria-hidden size={15} />{name}
                  </button>
                )
              })}
            </div>
            <label className="trail-field">
              <span className="sr-only">Ta situation</span>
              <textarea ref={situationInput} value={situation} maxLength={90} required rows={2}
                placeholder="Décris un moment précis…" onChange={(event) => setSituation(event.target.value)} />
            </label>
            <div className="situations">
              {examples.map((s) => <button key={s} type="button" onClick={() => setSituation(s)} aria-pressed={situation === s}>{s}</button>)}
            </div>
            <details className="trail-extras">
              <summary><ChevronDown aria-hidden size={16} /> Plus de détails (facultatif)</summary>
              <label>Ce que ça fait de toi<input name="identity" value={identity} onChange={(event) => setIdentity(event.target.value)} maxLength={90} /></label>
              <label>Date cible<input name="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} type="date" /></label>
              <label>Ton propre premier pas<input name="action" value={action} onChange={(event) => setAction(event.target.value)} maxLength={160} /></label>
            </details>
            <button type="submit" disabled={!situation.trim()} className="trail-cta">Créer ma quête <ArrowRight size={19} aria-hidden /></button>
          </div>
        </form>
      </section>
    )
  }

  return (
    <>
      <section className="expedition welcome-scene">
        <div className="trail-wrap">
          <div className="scene-copy">
            {onCancel && <button className="trail-back" type="button" onClick={onCancel}>
              <ArrowLeft size={17} aria-hidden /> Retour à mes quêtes
            </button>}
            <h1>Qui veux-tu<br /><em>devenir ?</em></h1>
            <p>Transforme ton objectif en quête. Trouve un premier pas à faire aujourd’hui, à ton rythme.</p>
            <form onSubmit={(event) => { event.preventDefault(); if (title.trim()) changePage(true) }}>
              <label className="trail-field">
                <Feather size={21} aria-hidden />
                <span className="sr-only">Ton objectif</span>
                <input ref={goalInput} value={title} required pattern=".*\S.*" maxLength={90}
                  placeholder="Je veux…" onChange={(event) => setTitle(event.target.value)} />
              </label>
              <button type="submit" className="trail-cta">Commencer <ArrowRight size={19} aria-hidden /></button>
            </form>
            <div className="trust-line"><LockKeyhole size={14} aria-hidden /> Compte facultatif · Sauvegarde sur cet appareil</div>
          </div>
        </div>
      </section>
      <section className="trail-wrap ideas" aria-labelledby="ideas-heading">
        <div className="ideas-heading">
          <h2 id="ideas-heading"><Sparkles aria-hidden />Besoin d’inspiration ?</h2>
          <button type="button" onClick={() => setRound((n) => (n + 1) % ideas[0]!.titles.length)}>
            <Shuffle aria-hidden size={16} />Autres idées
          </button>
        </div>
        <div className="idea-grid" aria-live="polite">
          {ideas.map((idea) => {
            const name = idea.titles[round]!
            const chosen = title === name
            return (
              <button key={idea.image} type="button" aria-pressed={chosen}
                onClick={() => {
                  if (title !== name) setSituation('')
                  setTitle(name)
                  setDomain(idea.domain)
                  goalInput.current?.focus({ preventScroll: true })
                  goalInput.current?.scrollIntoView({ block: 'nearest' })
                }}>
                <img src={import.meta.env.BASE_URL + 'art/' + idea.image + '.webp'} alt="" width={600} height={335} />
                <span>{name}</span>
                {chosen ? <Check aria-hidden /> : <ArrowRight aria-hidden />}
              </button>
            )
          })}
        </div>
      </section>
    </>
  )
}
