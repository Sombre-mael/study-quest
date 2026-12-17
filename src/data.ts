import {
  Atom,
  BookOpen,
  Brain,
  Calculator,
  Code,
  Dna,
  Drama,
  Dumbbell,
  Feather,
  FlaskConical,
  Globe,
  Hourglass,
  Landmark,
  Languages,
  Leaf,
  Lightbulb,
  type LucideIcon,
  Microscope,
  Music,
  Palette,
  PenTool,
  Scale,
  Sigma,
  Telescope,
} from 'lucide-react'

import { addDays, type ISODate } from './lib/dates'
import { DEFAULT_HOME_BLOCKS, goalNotionId, type Card, type Goal, type Quest } from './lib/quest'

// Every string, subject, option and seed card in the app lives here. Start editing here.

export const copy = {
  brand: 'Study Quest',
  headline: 'Study Quest',
  subcopy: 'Un projet à tenir, une date qui approche : répartis les séances, lance le minuteur, coche ce qui est fait.',
  cta: 'Planifier une séance',
  planTitle: 'Préparer une échéance',
  planIntro: 'Choisis le domaine et la date de l’échéance. L’app répartit les séances sur les jours qui précèdent.',
  planConfirm: 'Ajouter au planning',
  addSession: 'Ajouter une séance',
  resetDemo: 'Revenir au monde d’exemple',
  emptyDay: 'Rien de prévu',
  onboardingTitle: 'Ton monde attend son premier objectif',
  onboardingBody: 'Un corps, un esprit, un lien : écris ce que tu veux devenir, et l’app en fait une quête — des cartes à écrire, une épreuve à passer, un personnage qui change. Le planning de séances reste là, en soutien, quand une échéance l’exige.',
  statsTitle: 'Progression',
  statsIntro: 'Ce que tu as vraiment fait, domaine par domaine.',
  questsTitle: 'Journal de jeu',
  questsIntro: 'Tes défis du jour, tes boss et tes badges. Les quêtes, elles, vivent dans tes objectifs.',
  subjectsTitle: 'Domaines du planning',
  subjectsIntro: 'Le planning se range par domaine de vie, comme le plateau. Tu peux en ajouter, les renommer ou changer leur couleur. Les objectifs, eux, vivent dans le monde.',
  styleguideTitle: 'Guide de style',
}

/**
 * A brand-new visitor opens on an empty world and its onboarding panel; the
 * sample world stays one click away ("Charger un monde d'exemple").
 * Set this to true to fill first visits with demo cards again.
 */
export const seedForNewUsers = false

/** Icons a subject can wear. Keys are stored, so add new ones at the end. */
export const subjectIcons = {
  flask: FlaskConical,
  calculator: Calculator,
  book: BookOpen,
  hourglass: Hourglass,
  leaf: Leaf,
  atom: Atom,
  languages: Languages,
  globe: Globe,
  music: Music,
  palette: Palette,
  dumbbell: Dumbbell,
  code: Code,
  brain: Brain,
  microscope: Microscope,
  landmark: Landmark,
  pen: PenTool,
  sigma: Sigma,
  dna: Dna,
  telescope: Telescope,
  feather: Feather,
  scale: Scale,
  lightbulb: Lightbulb,
  drama: Drama,
} satisfies Record<string, LucideIcon>

export type IconKey = keyof typeof subjectIcons

/** Chip colours a subject can wear, in picker order. */
export const subjectColors = [
  { name: 'Violet', value: '#7c3aed' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Encre', value: '#0a0a0a' },
  { name: 'Soleil', value: '#fbbf24' },
  { name: 'Vert', value: '#16a34a' },
  { name: 'Bleu', value: '#2563eb' },
  { name: 'Rose', value: '#e11d74' },
  { name: 'Cyan', value: '#0891b2' },
  { name: 'Rouge', value: '#dc2626' },
  { name: 'Sarcelle', value: '#0b8078' },
  { name: 'Indigo', value: '#4f46e5' },
  { name: 'Pierre', value: '#78716c' },
]

export type Subject = {
  id: string
  name: string
  /** Chip background. The glyph colour is worked out from it. */
  color: string
  icon: IconKey
}

/**
 * The planner is cut by the same five life domains as the map. A session says
 * what you actually do (a run, a call, a rehearsal); the domain says where it
 * belongs, so no school subject is imposed on anybody.
 */
export const seedSubjects: Subject[] = [
  { id: 'corps', name: 'Corps', color: '#f97316', icon: 'dumbbell' },
  { id: 'esprit', name: 'Esprit', color: '#2563eb', icon: 'brain' },
  { id: 'liens', name: 'Liens', color: '#e11d74', icon: 'globe' },
  { id: 'metier', name: 'Métier', color: '#0891b2', icon: 'landmark' },
  { id: 'creation', name: 'Création', color: '#7c3aed', icon: 'palette' },
]

/** The school subject list shipped by earlier versions, replaced on sight. */
export const legacySubjectIds = ['chemistry', 'maths', 'english', 'history', 'biology', 'physics', 'languages', 'geography']

/** Shown when a card points at a subject that has since been deleted. */
export const missingSubject: Subject = { id: '?', name: 'Sans domaine', color: '#94a3a2', icon: 'book' }

export type Item = {
  id: string
  kind: 'session' | 'test'
  subject: string
  /** Sessions can serve a quest: the act lands on this goal, not the terrain. */
  goalId?: string
  title: string
  subtitle?: string
  /** Sessions only. Tests do not count towards a day's total. */
  minutes: number
  date: ISODate
  /** Position within the day. */
  order: number
  /** Sessions made by the planner point at their test. */
  testId?: string
  /** Tests only: how much study the test needs, for the readiness meter. */
  target?: number
  done?: boolean
}

/** One stretch of real study: a ticked-off session or time in the focus timer. */
export type LogEntry = {
  id: string
  date: ISODate
  subject: string
  minutes: number
  itemId?: string
  source: 'done' | 'focus'
}

export type Settings = {
  /** Most minutes a day should hold. 0 turns the limit off. */
  dailyLimit: number
  /** Minutes of study that count as a good day and unlock the chest. */
  dailyGoal: number
  focusMinutes: number
  breakMinutes: number
  /** A nudge when a quest has slept for days. Off until asked. */
  remindDormant: boolean
  /** The same hour every day: the habit that keeps a streak alive. */
  remindDaily: boolean
  /** Local hour the daily nudge goes out, 0..23. */
  remindHour: number
  /** A second, softer nudge in the evening, only when the day is still empty. */
  remindCatchUp: boolean
  /** Local hour of that evening nudge, 0..23. */
  catchUpHour: number
  /** Short sounds inside the app: block end, card done, chest. */
  sounds: boolean
}

export const defaultSettings: Settings = {
  dailyLimit: 120,
  dailyGoal: 30,
  focusMinutes: 25,
  breakMinutes: 5,
  remindDormant: false,
  remindDaily: false,
  remindHour: 18,
  remindCatchUp: false,
  catchUpHour: 21,
  sounds: true,
}

export const dailyLimitOptions = [0, 60, 90, 120, 180, 240]
export const dailyGoalOptions = [10, 15, 20, 30, 45, 60]
export const focusOptions = [15, 25, 45, 50]
export const breakOptions = [5, 10, 15]
/** Hours a daily nudge can land on: morning, lunch, after school, evening. */
export const reminderHourOptions = [8, 12, 18, 20, 21]
/** Hours an evening catch-up can land on: late enough to still fit a session. */
export const catchUpHourOptions = [19, 20, 21]

/** Tests without a planned total aim for this much study. */
export const defaultTarget = 180
/** Study in the weeks before a test counts towards its readiness. */
export const readinessWindowDays = 21

/** Gestures the planner cycles through, first session to last. */
export const techniques = {
  first: ['repérer l’essentiel', 'écrire un premier jet'],
  middle: ['répéter à voix haute', 'revoir un point faible', 'refaire sans notes'],
  last: ['essai chronométré', 'répétition complète'],
}

export const durationOptions = [15, 20, 30, 45, 60, 90]
export const totalOptions = [60, 120, 180, 240, 300, 360]

const SEED_CORPS = 'seed-goal-corps'
const SEED_ESPRIT = 'seed-goal-esprit'
const SEED_LIENS = 'seed-goal-liens'

/**
 * The sample world, laid out around today: one quest per domain the app
 * promises (a body, a mind, a link). The planner keeps only the sessions that
 * serve them, plus one test, so a loaded sample reads as a life and not a
 * timetable.
 */
export function seedItems(today: ISODate): Item[] {
  const d = (n: number) => addDays(today, n)
  const rows: Array<Omit<Item, 'order'>> = [
    { id: 'seed-1', kind: 'session', subject: 'esprit', goalId: SEED_ESPRIT, title: 'Cartes d’espagnol', subtitle: 'Salutations et présentations', minutes: 20, date: d(-2), done: true },
    { id: 'seed-2', kind: 'session', subject: 'corps', goalId: SEED_CORPS, title: 'Footing au parc', subtitle: '15 minutes sans pause', minutes: 25, date: d(-1), done: true },
    { id: 'seed-3', kind: 'session', subject: 'esprit', goalId: SEED_ESPRIT, title: 'Conversation avec Léa', minutes: 20, date: d(1) },
    { id: 'seed-4', kind: 'session', subject: 'corps', goalId: SEED_CORPS, title: 'Footing au parc', subtitle: '20 minutes, sans chrono', minutes: 30, date: d(2) },
    { id: 'seed-5', kind: 'session', subject: 'metier', title: 'Parler 5 minutes sans notes', subtitle: 'Seul, chrono', minutes: 45, date: d(4) },
    { id: 'seed-6', kind: 'test', subject: 'metier', title: 'Échéance : parler 10 minutes', minutes: 0, date: d(6), target: 180 },
  ]
  const perDay = new Map<string, number>()
  return rows.map((r) => {
    const order = perDay.get(r.date) ?? 0
    perDay.set(r.date, order + 1)
    return { ...r, order }
  })
}

/**
 * Study already done before today, so the world and the progress page have
 * acts on the first visit. The two sessions tied to a goal feed that quest;
 * the rest are the planner's own ground.
 */
export function seedLog(today: ISODate): LogEntry[] {
  const d = (n: number) => addDays(today, n)
  return [
    { id: 'seed-log-1', date: d(-2), subject: 'esprit', minutes: 20, itemId: 'seed-1', source: 'done' },
    { id: 'seed-log-2', date: d(-1), subject: 'corps', minutes: 25, itemId: 'seed-2', source: 'done' },
    { id: 'seed-log-3', date: d(-3), subject: 'metier', minutes: 40, source: 'focus' },
    { id: 'seed-log-4', date: d(-5), subject: 'esprit', minutes: 30, source: 'focus' },
    { id: 'seed-log-5', date: d(-7), subject: 'creation', minutes: 25, source: 'focus' },
  ]
}

/** Three quests, one per domain, each already holding a next step and a past. */
export function seedQuest(today: ISODate): Quest {
  const d = (n: number) => addDays(today, n)
  const esprit = goalNotionId(SEED_ESPRIT)

  const goals: Goal[] = [
    {
      id: SEED_CORPS,
      title: 'Courir 30 minutes sans m’arrêter',
      identity: 'quelqu’un qui tient parole',
      domainId: 'corps',
      createdAt: d(-12),
      targetDate: d(28),
      nextAction: 'Sortir jeudi, 20 minutes, sans chrono',
      situation: 'Après une journée assis·e',
      nextStep: null,
      attempts: [],
      steps: [
        { id: 'seed-step-1', title: 'Écrire un plan de quatre semaines', doneAt: d(-9) },
        { id: 'seed-step-2', title: 'Courir 15 minutes sans pause', doneAt: d(-1) },
        { id: 'seed-step-3', title: 'Courir 30 minutes sans pause', doneAt: null },
      ],
      ritual: null,
      status: 'active',
      closedAt: null,
    },
    {
      id: SEED_ESPRIT,
      title: 'Tenir une conversation en espagnol',
      identity: 'quelqu’un qui ose parler, même mal',
      domainId: 'esprit',
      createdAt: d(-20),
      targetDate: d(45),
      nextAction: 'Écrire trois cartes sur les salutations',
      situation: 'Quand je dois expliquer ce que j’ai appris',
      nextStep: null,
      attempts: [],
      steps: [
        { id: 'seed-step-4', title: 'Choisir 300 mots utiles', doneAt: d(-14) },
        { id: 'seed-step-5', title: 'Tenir cinq minutes avec un ami', doneAt: null },
      ],
      ritual: null,
      status: 'active',
      closedAt: null,
    },
    {
      id: SEED_LIENS,
      title: 'Appeler ma sœur chaque dimanche',
      identity: 'quelqu’un qui est là',
      domainId: 'liens',
      createdAt: d(-6),
      targetDate: d(56),
      nextAction: 'Noter un rappel pour dimanche',
      situation: 'En famille, quand la conversation retombe',
      nextStep: null,
      attempts: [],
      steps: [{ id: 'seed-step-6', title: 'Un premier appel, sans excuse', doneAt: d(-6) }],
      ritual: null,
      status: 'active',
      closedAt: null,
    },
  ]

  const cards: Card[] = [
    {
      id: 'seed-card-1',
      notionId: esprit,
      title: goals[1]!.title,
      question: '« Bonjour, comment tu t’appelles ? »',
      answer: 'Hola, ¿cómo te llamas?',
      createdAt: d(-10),
    },
    {
      id: 'seed-card-2',
      notionId: esprit,
      title: goals[1]!.title,
      question: '« Je m’appelle Marco, et toi ? »',
      answer: 'Me llamo Marco, ¿y tú?',
      createdAt: d(-8),
    },
    {
      id: 'seed-card-3',
      notionId: esprit,
      title: goals[1]!.title,
      question: '« Je voudrais un café, s’il te plaît. »',
      answer: 'Quisiera un café, por favor.',
      createdAt: d(-4),
    },
  ]

  return {
    goals,
    cards,
    firstSteps: [],
    defi: null,
    plays: [
      {
        id: 'seed-play-1',
        date: d(-3),
        notionId: esprit,
        title: goals[1]!.title,
        minutes: 4,
        correct: 4,
        total: 5,
        result: 'win',
      },
    ],
    // The body was reviewed in this week's rendezvous; the mind is up next.
    reviews: { [SEED_CORPS]: { date: today, verdict: 'advancing' } },
    memory: {
      [esprit]: { state: 'seen', interval: 4.4, lastSeen: d(-3), audace: 6, lastAudace: d(-3) },
    },
    aspirations: ['Apprendre sans me presser.', 'Être quelqu’un qui ose parler.', 'Garder du temps pour ceux que j’aime.'],
    emblem: 'star',
    blocks: DEFAULT_HOME_BLOCKS,
  }
}
