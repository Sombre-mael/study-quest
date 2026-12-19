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
  esprit: ['Quand je travaille seul·e', 'Devant un exercice qui me bloque', 'Quand je dois expliquer ce que j’ai appris'],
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

/**
 * The words of the situation decide the gesture, not only its domain: someone
 * who writes "en réunion" and someone who writes "devant une candidature" do
 * not get the same pas, even in the same domain. Words are matched without
 * accents; a situation the app does not recognise keeps the domain's ladder.
 */
type Lens = { id: string; words: string[]; stages: Gesture[] }

// These two situations can belong to a learning goal, a job or a creative project.
const projectContexts: Lens[] = [
  {
    id: 'mobile',
    words: ['appli mobile', 'application mobile', 'app mobile', 'ecran mobile'],
    stages: [
      { text: 'Dessine un seul écran de ton application sur papier. Indique où appuyer en premier.', why: 'Tu peux tester la première action sans avoir à coder l’écran.' },
      { text: 'Montre le croquis à quelqu’un et demande-lui où il appuierait.', why: 'Son premier choix te montre ce qui est déjà clair.' },
      { text: 'Modifie un élément du croquis et refais le test.', why: 'En changeant une seule chose, tu peux comparer les deux essais.' },
    ],
  },
  {
    id: 'backend',
    words: ['backend', 'back-end', 'back end', 'cote serveur'],
    stages: [
      { text: 'Trace le trajet d’une requête entre l’application, le serveur et la base de données.', why: 'Le schéma te permet de vérifier ce que chaque étape reçoit et renvoie.' },
      { text: 'Choisis une requête de ton projet et compare sa réponse à ton schéma.', why: 'Tu peux repérer la première différence entre ta prévision et le résultat.' },
      { text: 'Explique comment le serveur doit répondre si la donnée demandée est absente.', why: 'Ce cas te permet de préciser ce que l’application devra afficher.' },
    ],
  },
]

const LENSES: Record<string, Lens[]> = {
  corps: [
    {
      id: 'matin',
      words: ['matin', 'reveil', 'lever'],
      stages: [
        { text: 'Avant de sortir, bois un verre d’eau et étire-toi 60 secondes.', why: 'Le matin installe l’énergie du jour. Un verre d’eau et une minute d’étirement coûtent moins qu’un café.' },
        { text: 'Sors prendre 5 minutes d’air avant ta première tâche.', why: 'Cinq minutes dehors réveillent mieux qu’un écran. Le geste tient même un matin pressé.' },
        { text: 'Mets ton réveil à l’heure que tu choisis, et lève-toi trois matins de suite.', why: 'Trois matins de suite font une habitude datée. Un seul matin ne prouve rien encore.' },
      ],
    },
    {
      id: 'assis',
      words: ['assis', 'bureau', 'chaise'],
      stages: [
        { text: 'Lève-toi et marche 2 minutes, sans écran.', why: 'Deux minutes debout suffisent à dénouer le dos et à relancer l’attention.' },
        { text: 'Sors marcher 8 minutes avant de te rasseoir.', why: 'Huit minutes de marche changent la fin de journée plus sûrement qu’une pause en position assise.' },
        { text: 'Ajoute 10 minutes de mouvement à ta journée, à l’heure que tu choisis.', why: 'Une heure fixée rend le mouvement prévisible : demain, tu n’as plus à décider.' },
      ],
    },
    {
      id: 'soir',
      words: ['soir', 'dormir', 'coucher', 'nuit'],
      stages: [
        { text: 'Pose l’écran 10 minutes avant de te coucher et respire lentement.', why: 'Dix minutes sans écran aident à s’endormir plus vite. Court, donc tenable ce soir même.' },
        { text: 'Éteins les écrans 30 minutes avant le lit, ce soir.', why: 'Le sommeil gagne plus d’une demi-heure de calme que d’un coucher forcé plus tôt.' },
        { text: 'Couche-toi à la même heure trois soirs de suite.', why: 'Trois soirs à la même heure règlent mieux le sommeil qu’une grasse matinée le week-end.' },
      ],
    },
  ],
  esprit: [
    ...projectContexts,
    {
      id: 'reviser',
      words: ['revis', 'seul'],
      stages: [
        { text: 'Choisis une seule idée et explique-la à voix haute, sans notes.', why: 'Une idée dite sans notes montre ce qui manque. Relire donne seulement l’impression de savoir.' },
        { text: 'Écris trois questions sur ce que tu apprends, puis réponds sans regarder.', why: 'Écrire les questions toi-même prépare la vraie épreuve, pas la relecture.' },
        { text: 'Refais une question de mémoire le lendemain, avant de relire.', why: 'Se souvenir avant de relire fixe mieux qu’une deuxième lecture le même soir.' },
      ],
    },
    {
      id: 'bloque',
      words: ['bloque', 'exercice', 'coince'],
      stages: [
        { text: 'Écris en une phrase ce qui te bloque exactement.', why: 'Nommer le blocage le réduit à un problème précis, et un problème précis se traite.' },
        { text: 'Fais seulement le premier pas de l’exercice, puis arrête-toi.', why: 'S’arrêter après le premier pas enlève la peur du reste. Demain, le deuxième sera plus court.' },
        { text: 'Reprends l’exercice 10 minutes et note ce qui l’a débloqué.', why: 'Noter ce qui débloque donne une méthode à réutiliser au prochain blocage.' },
      ],
    },
    {
      id: 'expliquer',
      words: ['explique', 'appris', 'presenter'],
      stages: [
        { text: 'Explique une seule idée à voix haute, en trois phrases, sans notes.', why: 'Trois phrases sans notes disent si l’idée est comprise, ou seulement reconnue.' },
        { text: 'Explique deux idées, puis note la question que tu n’as pas su traiter.', why: 'La question qui bloque vaut plus que la page relue : c’est elle qu’il faut travailler.' },
        { text: 'Explique le sujet entier en 3 minutes, à quelqu’un ou devant ton téléphone.', why: 'Trois minutes tenues d’un bout à l’autre prouvent que tu sais l’expliquer sans filet.' },
      ],
    },
  ],
  liens: [
    {
      id: 'telephone',
      words: ['telephone', 'appel', 'connais peu', 'sms'],
      stages: [
        { text: 'Envoie un message de deux lignes à une personne que tu connais peu.', why: 'Deux lignes suffisent à rouvrir un lien. Un message envoyé compte plus qu’un appel prévu.' },
        { text: 'Appelle quelqu’un 3 minutes, sans autre but que de prendre des nouvelles.', why: 'Trois minutes d’appel font plus pour le lien qu’une heure de messages écrits.' },
        { text: 'Propose un appel ou un café à la personne, avec une date précise.', why: 'Une date précise transforme une intention en rendez-vous. Sans date, rien n’arrive.' },
      ],
    },
    {
      id: 'famille',
      words: ['famille', 'table', 'parents', 'maison'],
      stages: [
        { text: 'Pose une question ouverte à table et écoute la réponse jusqu’au bout.', why: 'Écouter sans préparer sa réplique change le ton d’un repas plus qu’une phrase apprise.' },
        { text: 'Raconte une chose de ta journée en trois phrases, sans attendre qu’on te la demande.', why: 'Se rendre visible sans y être invité fait exister la conversation. Trois phrases suffisent.' },
        { text: 'Relance la conversation une deuxième fois dans la même soirée.', why: 'La deuxième relance change une soirée. La première est déjà faite.' },
      ],
    },
    {
      id: 'non',
      words: ['dire non', 'refus', 'non'],
      stages: [
        { text: 'Écris la phrase de refus en une ligne, et lis-la à voix haute.', why: 'Dire la phrase une fois seul·e enlève le plus gros du trac. La deuxième fois, ce n’est plus la première.' },
        { text: 'Dis non à une petite demande aujourd’hui, sans te justifier.', why: 'Un refus court s’apprend mieux qu’un long discours. Tu gardes le droit de ne pas te justifier.' },
        { text: 'Dis non à une demande importante, et propose autre chose si tu veux.', why: 'Un refus qui propose garde le lien : tu refuses la demande, pas la personne.' },
      ],
    },
  ],
  metier: [
    ...projectContexts,
    {
      id: 'reunion',
      words: ['reunion', 'prise de parole', 'prendre la parole', 'meeting'],
      stages: [
        { text: 'Écris la phrase que tu veux dire en réunion, et lis-la à voix haute.', why: 'Une phrase écrite puis dite existe déjà le jour venu. Le trac tombe sur des mots connus.' },
        { text: 'Prends la parole une fois en réunion, même pour une question courte.', why: 'Une seule prise de parole change ta place dans le groupe. Trois minutes suffisent.' },
        { text: 'Prépare deux points et dis-les en ouverture de réunion.', why: 'Ouvrir la réunion t’installe avant les autres. Deux points préparés, dix secondes chacun.' },
      ],
    },
    {
      id: 'candidature',
      words: ['candidature', 'cv', 'lettre', 'poste'],
      stages: [
        { text: 'Écris la première phrase de ta candidature, sans la corriger.', why: 'Une première phrase imparfaite ouvre le fichier. La perfection vient après, jamais avant.' },
        { text: 'Écris les cinq lignes qui disent pourquoi cette place.', why: 'Cinq lignes précises pèsent plus qu’une page qui parle de toi en général.' },
        { text: 'Envoie la candidature, même imparfaite.', why: 'Une candidature envoyée apprend plus qu’une version parfaite restée sur ton écran.' },
      ],
    },
    {
      id: 'question',
      words: ['question', 'court', 'imprevu'],
      stages: [
        { text: 'Réponds à voix haute, en une phrase, à une question qui te met mal à l’aise.', why: 'Une phrase dite une fois enlève l’effet de surprise. Le jour venu, tu reconnais ta voix.' },
        { text: 'Prépare trois réponses de 20 secondes aux questions qui te bloquent.', why: 'Trois réponses courtes couvrent la plupart des questions dures. Le reste s’improvise.' },
        { text: 'Réponds sans notes à une question, en 60 secondes, et note ce qui a manqué.', why: 'Soixante secondes révèlent le trou dans ta réponse. La note devient le prochain pas.' },
      ],
    },
  ],
  creation: [
    ...projectContexts,
    {
      id: 'page-blanche',
      words: ['page blanche', 'blanc', 'vierge', 'commencer', 'demarrer'],
      stages: [
        { text: 'Écris une phrase volontairement mauvaise pour démarrer.', why: 'Une phrase mauvaise enlève la pression du premier mot. Corriger vient toujours après.' },
        { text: 'Fais 10 minutes de version laide, sans relire.', why: 'Dix minutes sans relecture produisent plus qu’une heure d’attente d’une bonne idée.' },
        { text: 'Termine une petite partie et note ce qui reste.', why: 'Finir une partie laisse un projet vivant. La liste de ce qui reste devient le prochain pas.' },
      ],
    },
    {
      id: 'montrer',
      words: ['montrer', 'presenter', 'publier', 'exposer'],
      stages: [
        { text: 'Montre ce que tu as fait à une personne, sans explication.', why: 'Sans explication, tu vois si le travail parle seul. C’est le seul retour qui compte.' },
        { text: 'Demande une seule remarque, et ne te défends pas.', why: 'Écouter une remarque sans te défendre apprend plus que trois avis demandés à la hâte.' },
        { text: 'Montre le travail à trois personnes, dans la même semaine.', why: 'Trois regards font une vraie preuve. Un seul avis peut être un cas particulier.' },
      ],
    },
    {
      id: 'finir',
      words: ['finir', 'terminer', 'projet'],
      stages: [
        { text: 'Écris la liste des trois choses qui restent.', why: 'Trois lignes rendent la fin visible. Un projet sans liste paraît toujours entier.' },
        { text: 'Finis la plus petite des trois, aujourd’hui.', why: 'La plus petite finit par être faite. Elle rend le reste plus court.' },
        { text: 'Fixe une heure pour finir le projet, et note-la.', why: 'Une heure notée engage plus qu’une intention. La fin devient un rendez-vous.' },
      ],
    },
  ],
}

/** Accents and capitals removed, so "Réunion" and "reunion" read the same. */
function plain(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/** The lens the situation points at, or null when no word fits. */
export function situationLens(goal: Goal): string | null {
  const text = plain(goal.situation)
  const lens = (LENSES[goal.domainId] ?? []).find((it) => it.words.some((word) => text.includes(word)))
  return lens?.id ?? null
}

/** The ladder for this quest: the situation's one if a word fits, the domain's otherwise. */
function stageList(goal: Goal): Gesture[] {
  const text = plain(goal.situation)
  const lens = (LENSES[goal.domainId] ?? []).find((it) => it.words.some((word) => text.includes(word)))
  return lens?.stages ?? STAGES[goal.domainId] ?? STAGES.esprit!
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
    const context = situationLens(goal)
    if (context === 'mobile') {
      return { text: 'Dessine seulement le bouton principal et donne-lui un nom.', why: 'Ce bouton représente la première chose à faire dans ton application.', situation: goal.situation, from: 'suggested' }
    }
    if (context === 'backend') {
      return { text: 'Écris en une phrase ce que l’application demande au serveur.', why: 'Tu pourras compléter la réponse après avoir précisé la demande.', situation: goal.situation, from: 'suggested' }
    }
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
