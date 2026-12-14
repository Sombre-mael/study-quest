import type { ISODate } from './dates'
import { uid } from './format'
import { domainOf, type Attempt, type AttemptOutcome, type Goal, type NextStep, type Quest } from './quest'

// The path the product makes obvious: a direction, one piece of context, one
// short gesture, then a point on what really happened. Everything here is local
// and written by hand — no generation, no key. The app suggests; the person
// accepts, rewrites or passes, and a suggestion is never a decision taken for
// them.

/** The situations worth naming, one short list per domain. Free text is welcome. */
export const SITUATIONS: Record<string, string[]> = {
  corps: ['Le matin, avant de sortir', 'Après une journée assis·e', 'Le soir, avant de dormir'],
  esprit: ['Quand je révise seul·e', 'Devant un exercice qui me bloque', 'Quand je dois expliquer ce que j’ai appris'],
  liens: ['Au téléphone avec quelqu’un que je connais peu', 'En famille, quand la conversation retombe', 'Quand je dois dire non'],
  metier: ['En réunion, quand je dois prendre la parole', 'Devant une candidature à écrire', 'Quand une question me prend de court'],
  creation: ['Devant la page blanche', 'Quand je dois montrer ce que j’ai fait', 'Quand je dois finir un projet'],
}

type Gesture = { text: string; why: string }

/**
 * Three gestures per domain, from the smallest to the one that asks more. After
 * a gesture that worked, the app proposes the next size; after one that did not,
 * it goes back to the shorter version instead of asking for more willpower.
 */
const STAGES: Record<string, Gesture[]> = {
  corps: [
    {
      text: 'Tiens-toi droit 90 secondes et respire lentement, sans écran.',
      why: 'Le corps répond tout de suite : une minute et demie suffit à sentir que tu peux agir, sans attendre la motivation.',
    },
    {
      text: 'Sors marcher 5 minutes, sans téléphone.',
      why: 'Cinq minutes dehors changent l’énergie de la journée. Le geste est court, donc il tient même un jour chargé.',
    },
    {
      text: 'Bouge 10 minutes comme tu l’as choisi, et note l’heure où tu l’as fait.',
      why: 'Dix minutes et une heure notée font une habitude datée : demain, tu sauras exactement quand recommencer.',
    },
  ],
  esprit: [
    {
      text: 'Écris en une phrase ce que tu veux savoir faire, puis lis-la à voix haute.',
      why: 'Nommer un seul résultat évite de se disperser. Une phrase écrite se relit demain, une intention vague non.',
    },
    {
      text: 'Explique à voix haute, en trois phrases et sans notes, ce que tu as compris.',
      why: 'Parler sans notes montre ce qui manque vraiment, là où relire donne l’impression de savoir.',
    },
    {
      text: 'Prends une question que tu ne sais pas traiter et réponds-y en deux minutes.',
      why: 'Une question réelle vaut mieux qu’une relecture : tu vois ta réponse, pas ton intention.',
    },
  ],
  liens: [
    {
      text: 'Envoie un message à une personne que tu n’as pas contactée depuis un mois.',
      why: 'Le lien se rouvre par un geste minuscule. Une phrase envoyée compte plus qu’un projet d’appel.',
    },
    {
      text: 'Pose une question ouverte à quelqu’un et écoute la réponse jusqu’au bout.',
      why: 'Écouter sans préparer sa réplique change le ton d’une conversation plus sûrement qu’une phrase apprise.',
    },
    {
      text: 'Dis à voix haute ce que tu veux demander, puis demande-le à la personne concernée.',
      why: 'Dire la demande une fois seul·e enlève le plus gros du trac : la deuxième fois, ce n’est plus la première.',
    },
  ],
  metier: [
    {
      text: 'Écris en trois lignes ce que tu veux obtenir, comme si tu le disais à un collègue.',
      why: 'Trois lignes obligent à choisir un résultat. C’est ce texte qui servira dans la vraie situation.',
    },
    {
      text: 'Prépare une réponse de 30 secondes à la question qui te bloque, et dis-la à voix haute.',
      why: 'Trente secondes préparées valent mieux qu’une heure de notes : le jour venu, tu reconnais tes phrases.',
    },
    {
      text: 'Envoie le message ou la candidature que tu repousses, même imparfait.',
      why: 'Une version envoyée apprend plus qu’une version parfaite restée sur ton écran.',
    },
  ],
  creation: [
    {
      text: 'Fais une version de 5 minutes de ce que tu veux créer, sans chercher à bien faire.',
      why: 'Cinq minutes de travail valent mieux qu’une page blanche idéale. On juge ensuite, pas avant.',
    },
    {
      text: 'Montre ce que tu as fait à une personne et demande une seule remarque.',
      why: 'Un seul retour extérieur dit si le travail se comprend. Une avalanche de retours, non.',
    },
    {
      text: 'Termine une petite partie du projet et note ce qui reste.',
      why: 'Finir une partie, même courte, laisse un projet vivant : la liste de ce qui reste devient le prochain pas.',
    },
  ],
}

/** Used after a gesture that did not reach the result: same ambition, smaller method. */
const FALLBACK: Record<string, Gesture> = {
  corps: {
    text: 'Lève-toi et étire-toi 30 secondes, une fois dans la journée.',
    why: 'Quand un geste ne passe pas, on le réduit avant de l’abandonner. Trente secondes, c’est impossible à rater.',
  },
  esprit: {
    text: 'Relis une seule ligne de ton cours, ferme le cahier, et redis-la de mémoire.',
    why: 'Une ligne retenue par cœur redonne le goût de continuer. C’est la méthode qui change, pas ton objectif.',
  },
  liens: {
    text: 'Dis une phrase simple à une personne de confiance, puis arrête-toi là.',
    why: 'Un petit geste réussi vaut mieux qu’un grand geste manqué. Tu gardes l’habitude de parler.',
  },
  metier: {
    text: 'Écris la première phrase de ce que tu repousses. Une phrase suffit pour aujourd’hui.',
    why: 'Commencer par une phrase contourne le blocage du départ. Le reste viendra sur cette phrase.',
  },
  creation: {
    text: 'Ouvre le fichier et écris une seule ligne.',
    why: 'Rouvrir le projet est le vrai premier pas. Une ligne écrite rend le deuxième pas plus simple.',
  },
}

function stageList(goal: Goal): Gesture[] {
  return STAGES[goal.domainId] ?? STAGES.esprit!
}

/**
 * The gesture the app proposes now, with its reason. A gesture that worked
 * opens the next size; a gesture that did not goes back to the short version,
 * and says so.
 */
export function suggestStep(goal: Goal): NextStep {
  const last = goal.attempts[goal.attempts.length - 1]
  const fallback = FALLBACK[goal.domainId] ?? FALLBACK.esprit!
  const stages = stageList(goal)
  if (last?.outcome === 'not-yet') {
    return { ...fallback, situation: goal.situation, from: 'suggested' }
  }
  const worked = goal.attempts.filter((attempt) => attempt.outcome === 'worked').length
  const stage = stages[Math.min(stages.length - 1, worked)] ?? stages[0]!
  return { ...stage, situation: goal.situation, from: 'suggested' }
}

/** The gesture on screen: what the person accepted, or the proposal. */
export function currentStep(goal: Goal): NextStep {
  return goal.nextStep ?? suggestStep(goal)
}

/** One sentence of context, kept on the quest. */
export function withSituation(goal: Goal, situation: string): Goal {
  return { ...goal, situation: situation.trim().slice(0, 90) }
}

/**
 * Accepting a gesture. An empty text is a pass: nothing is stored, and the app
 * keeps proposing without asking again today.
 */
export function withAcceptedStep(goal: Goal, text: string, from: 'suggested' | 'own'): Goal {
  const clean = text.trim().slice(0, 160)
  if (!clean) return { ...goal, nextStep: null }
  const proposed = suggestStep(goal)
  return {
    ...goal,
    nextStep: {
      text: clean,
      why: from === 'own' && clean !== proposed.text ? '' : proposed.why,
      situation: goal.situation,
      from,
    },
  }
}

/** Forgetting the accepted gesture without touching what was already learned. */
export function withoutStep(goal: Goal): Goal {
  return { ...goal, nextStep: null }
}

/**
 * The point after the gesture: one sentence on what really happened, and
 * whether it reached the result. Nothing already learned is erased either way.
 */
export function withAttempt(goal: Goal, date: ISODate, note: string, outcome: AttemptOutcome): { goal: Goal; attempt: Attempt } {
  const attempt: Attempt = {
    id: uid(),
    date,
    gesture: currentStep(goal).text,
    note: note.trim().slice(0, 200),
    outcome,
  }
  return { goal: { ...goal, attempts: [...goal.attempts, attempt], nextStep: null }, attempt }
}

/** Replaces the quest's copy of one goal. */
export function saveGoal(quest: Quest, goal: Goal): Quest {
  return { ...quest, goals: quest.goals.map((it) => (it.id === goal.id ? goal : it)) }
}

/** The days a point was really written, newest last. */
export function attemptDays(goal: Goal): ISODate[] {
  return [...new Set(goal.attempts.map((attempt) => attempt.date))].sort()
}

/** Worked gestures kept, newest first. */
export function gains(goal: Goal): Attempt[] {
  return goal.attempts.filter((attempt) => attempt.outcome === 'worked').reverse()
}

/** What the domain suggests for a quest nobody has written a step for yet. */
export function domainHint(goal: Goal): string {
  return `${domainOf(goal.domainId).name} · ${domainOf(goal.domainId).purpose}`
}
