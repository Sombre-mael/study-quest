import type { IconKey } from '../data'
import { normalizeDefi, type DefiRun } from './defi'
import { addDays, diffDays, fromISO, isISODate, type ISODate } from './dates'
import { uid } from './format'
import type { NotionState } from './world'

// Phases 2 and 3 of the pivot. The planner history is read, never rewritten;
// this slice is the first data the v2 world writes for itself.
//
// - a CARD is a question and its answer, written by hand under one notion;
// - an ÉPREUVE is a run of at most five cards. It leaves one ACT behind
//   (`plays`), touches the notion's memory and can earn Audace.

export type QuizResult = 'win' | 'fail'

/**
 * An objective, written by hand: a concrete thing to reach, and the person it
 * is meant to make of you. Every goal becomes one quest in the world; its
 * cards and épreuves are the steps that move it.
 */
/**
 * A palier: a step of a quest that is not a question. Ticking one is a real
 * act, so a body, a link or a craft can move without a single card.
 */
export type GoalStep = {
  id: string
  title: string
  /** The day it was actually done; null while it is still ahead. */
  doneAt: ISODate | null
}

/** The seven days, Monday first, so a picker reads like a French calendar. */
export const WEEKDAYS: Array<{ n: number; short: string; long: string }> = [
  { n: 1, short: 'L', long: 'lundi' },
  { n: 2, short: 'M', long: 'mardi' },
  { n: 3, short: 'M', long: 'mercredi' },
  { n: 4, short: 'J', long: 'jeudi' },
  { n: 5, short: 'V', long: 'vendredi' },
  { n: 6, short: 'S', long: 'samedi' },
  { n: 0, short: 'D', long: 'dimanche' },
]

export const ALL_WEEKDAYS = WEEKDAYS.map((day) => day.n)

/**
 * A gesture repeated on chosen days, with no end date. One tick per day it was
 * really done; the streak is read from those days, never kept in a counter, so
 * a forgotten day cannot be hidden. Days that are not planned break nothing.
 */
export type Ritual = {
  title: string
  /** The day it started. */
  since: ISODate
  /** The days of the week it is planned for (`0` is Sunday). */
  weekdays: number[]
  /** Every day it was really done, oldest first, one entry per day. */
  days: ISODate[]
}

/** Where a quest stands. A closed quest leaves the map but keeps its story. */
export type GoalStatus = 'active' | 'paused' | 'done' | 'dropped'

export const GOAL_STATUS: Record<GoalStatus, string> = {
  active: 'En cours',
  paused: 'En pause',
  done: 'Atteinte',
  dropped: 'Abandonnée',
}

export function isGoalStatus(value: unknown): value is GoalStatus {
  return value === 'active' || value === 'paused' || value === 'done' || value === 'dropped'
}

/** What a weekly review says about one quest. Pausing is a status, not a verdict. */
export type ReviewVerdict = 'advancing' | 'blocked'

/** The last verdict written for a quest, and the day it was written. */
export type GoalReview = { date: ISODate; verdict: ReviewVerdict }

/**
 * The next gesture: one short action and the reason it helps. The app proposes
 * it from the quest's domain and the situation; the person accepts it, rewrites
 * it, or passes. `situation` is kept so the reason can be read again later.
 */
export type NextStep = {
  text: string
  /** One or two sentences on what this gesture changes. Empty for a self-written one. */
  why: string
  situation: string
  /** Who wrote it: the app, or the person. */
  from: 'suggested' | 'own'
}

/** What a gesture really gave, said by the person in one sentence. */
export type AttemptOutcome = 'worked' | 'not-yet'

export type Attempt = {
  id: string
  date: ISODate
  /** The gesture as it was accepted, kept even after the next one arrives. */
  gesture: string
  /** What really happened, in the person's words. May be empty. */
  note: string
  outcome: AttemptOutcome
}

export type Goal = {
  id: string
  /** The quest's name, in one sentence: "Savoir tenir une conversation". */
  title: string
  /** Who reaching it makes you: "quelqu'un qui ose parler". May be empty. */
  identity: string
  /** The life domain it belongs to. The map is made of these, not subjects. */
  domainId: LifeDomainId
  createdAt: ISODate
  /** The day you mean to be there. Soft: it reminds, it never locks anything. */
  targetDate: ISODate | null
  /** The single next step, one line. Empty when nothing is planned yet. */
  nextAction: string
  /** The situation where the quest should change, one line. Step 2 of the path. */
  situation: string
  /** The gesture the person accepted. Null: the app proposes one, never imposes it. */
  nextStep: NextStep | null
  /** Every point written after a gesture, oldest first. Nothing is ever erased. */
  attempts: Attempt[]
  /** Paliers, in the order they should be tried. May be empty. */
  steps: GoalStep[]
  /** A daily gesture, tracked day after day. None until the player starts one. */
  ritual: Ritual | null
  status: GoalStatus
  /** The day it was closed, for an achieved or abandoned quest. */
  closedAt: ISODate | null
}

/** A quest on the map: still lived, even when it is resting. */
export function isOpenGoal(goal: Goal): boolean {
  return goal.status === 'active' || goal.status === 'paused'
}

export function stepProgress(goal: Goal): { total: number; done: number; share: number } {
  const total = goal.steps.length
  const done = goal.steps.filter((step) => step.doneAt !== null).length
  return { total, done, share: total > 0 ? done / total : 0 }
}

/** Days since the target date; null when there is none, negative while time remains. */
export function daysLate(goal: Goal, today: ISODate): number | null {
  return goal.targetDate ? diffDays(today, goal.targetDate) : null
}

/** Records a weekly verdict for one quest. The latest review wins. */
export function reviewGoal(quest: Quest, goalId: string, verdict: ReviewVerdict, date: ISODate): Quest {
  return { ...quest, reviews: { ...quest.reviews, [goalId]: { date, verdict } } }
}

/** The first ritual planned today and not yet ticked, with the quest it belongs to. */
export function ritualStillDue(quest: Quest, today: ISODate): { goal: Goal; title: string } | null {
  for (const goal of quest.goals) {
    if (!isOpenGoal(goal) || !goal.ritual) continue
    if (!ritualPlanned(goal.ritual, today)) continue
    if (goal.ritual.days.includes(today)) continue
    return { goal, title: goal.ritual.title }
  }
  return null
}

export function makeStep(title: string): GoalStep {
  return { id: uid(), title: title.trim(), doneAt: null }
}

export function makeRitual(title: string, since: ISODate, weekdays: number[] = ALL_WEEKDAYS): Ritual {
  return { title: title.trim(), since, weekdays: normalizeWeekdays(weekdays), days: [] }
}

/** Keeps only real day numbers, Monday-first order, no duplicate. */
export function normalizeWeekdays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return ALL_WEEKDAYS
  const kept = WEEKDAYS.map((day) => day.n).filter((n) => raw.includes(n))
  return kept.length ? kept : ALL_WEEKDAYS
}

/** Is this date one of the days the ritual is planned for? */
export function ritualPlanned(ritual: Ritual | null, day: ISODate): boolean {
  return !!ritual && ritual.weekdays.includes(fromISO(day).getDay())
}

/** "chaque jour" or "lundi, jeudi" — the frequency in words. */
export function ritualFrequencyLabel(ritual: Ritual | null): string {
  if (!ritual) return ''
  if (ritual.weekdays.length >= 7) return 'chaque jour'
  return WEEKDAYS.filter((day) => ritual.weekdays.includes(day.n))
    .map((day) => day.long)
    .join(', ')
}

/**
 * Planned days in a row up to today. A planned day not ticked yet today keeps
 * yesterday's run, because the day is not over; days off are skipped.
 */
export function ritualStreak(ritual: Ritual | null, today: ISODate): number {
  if (!ritual) return 0
  const done = new Set(ritual.days)
  let day = ritualPlanned(ritual, today) && !done.has(today) ? addDays(today, -1) : today
  let count = 0
  for (let i = 0; i < 400; i++) {
    if (!ritualPlanned(ritual, day)) {
      day = addDays(day, -1)
      continue
    }
    if (!done.has(day)) break
    count++
    day = addDays(day, -1)
  }
  return count
}

/** Ticks or unticks one day of the ritual. */
export function toggleRitualDay(goal: Goal, day: ISODate): Goal {
  if (!goal.ritual) return goal
  const done = goal.ritual.days.includes(day)
  const days = done ? goal.ritual.days.filter((it) => it !== day) : [...goal.ritual.days, day].sort()
  return { ...goal, ritual: { ...goal.ritual, days } }
}

/** The five domains the map is made of. A goal picks exactly one. */
export type LifeDomainId = 'corps' | 'esprit' | 'liens' | 'metier' | 'creation'

export const LIFE_DOMAINS: Array<{
  id: LifeDomainId
  name: string
  /** What this part of a life is about, in a few words. */
  purpose: string
  color: string
  icon: IconKey
}> = [
  { id: 'corps', name: 'Corps', purpose: 'santé, énergie, mouvement', color: '#f97316', icon: 'dumbbell' },
  { id: 'esprit', name: 'Esprit', purpose: 'apprendre, comprendre, penser', color: '#2563eb', icon: 'brain' },
  { id: 'liens', name: 'Liens', purpose: 'famille, amis, présence', color: '#e11d74', icon: 'globe' },
  { id: 'metier', name: 'Métier', purpose: 'travail, argent, projets', color: '#0891b2', icon: 'landmark' },
  { id: 'creation', name: 'Création', purpose: 'faire, inventer, montrer', color: '#7c3aed', icon: 'palette' },
]

/** Goals written before domains existed (and imported junk) land here. */
export const DEFAULT_DOMAIN_ID: LifeDomainId = 'esprit'

export function isLifeDomain(value: unknown): value is LifeDomainId {
  return LIFE_DOMAINS.some((domain) => domain.id === value)
}

/** The domain a goal is in, with the default standing in for anything odd. */
export function domainOf(id: string): (typeof LIFE_DOMAINS)[number] {
  return LIFE_DOMAINS.find((domain) => domain.id === id) ?? LIFE_DOMAINS.find((domain) => domain.id === DEFAULT_DOMAIN_ID)!
}

const GOAL_PREFIX = 'goal:'

/** A goal's notion id. Stable: cards and plays point at it. */
export function goalNotionId(goalId: string): string {
  return `${GOAL_PREFIX}${goalId}`
}

/** The goal a notion id stands for, or null for a planner notion. */
export function goalIdFromNotion(notionId: string): string | null {
  return notionId.startsWith(GOAL_PREFIX) ? notionId.slice(GOAL_PREFIX.length) : null
}

/** The marks a character can wear. Stored as a key, so old saves stay valid. */
export type Emblem = 'star' | 'flame' | 'leaf' | 'key'

export const EMBLEMS: Emblem[] = ['star', 'flame', 'leaf', 'key']

export type Card = {
  id: string
  notionId: string
  /** The notion's title at the time the card was written. */
  title: string
  question: string
  answer: string
  createdAt: ISODate
}

/** One épreuve: the act it writes, with its score and its duration. */
export type Play = {
  id: string
  date: ISODate
  notionId: string
  title: string
  minutes: number
  correct: number
  total: number
  result: QuizResult
}

/** What the épreuve remembers about one notion (rules §6 and §5). */
export type NotionMemory = {
  state: NotionState
  /** Days the notion is expected to hold. */
  interval: number
  lastSeen: ISODate
  /** Audace earned on this notion, and when it was last earned. */
  audace: number
  lastAudace: ISODate | null
}

/**
 * The first real gesture, done before any card exists: one action, ninety
 * seconds, no quiz. One entry per day it was really done, so the world keeps
 * every evening and the words can be read back tomorrow.
 */
export type FirstStep = { date: ISODate; text: string }

export type Quest = {
  /** What the player wants to become, one quest per objective. */
  goals: Goal[]
  /** Last quest chosen on the home screen. Older saves may omit it. */
  focusGoalId?: string
  cards: Card[]
  plays: Play[]
  /** Every time the first step was really done, oldest first. */
  firstSteps: FirstStep[]
  /** The seven-day path: its scenes, its choices and its proof. */
  defi: DefiRun | null
  /** The last weekly review of each quest, keyed by goal id. */
  reviews: Record<string, GoalReview>
  memory: Record<string, NotionMemory>
  /** Three sentences, one per slot. An empty slot is simply empty. */
  aspirations: string[]
  emblem: Emblem
  /**
   * The home screen, as blocks: their order and which ones show. A block that
   * is absent is simply hidden. It is a list of ids, never generated code.
   */
  blocks: HomeBlockId[]
}

/** The blocks the home screen is made of. */
export type HomeBlockId = 'pas' | 'quetes' | 'plateau' | 'defi' | 'personnage'

export const HOME_BLOCKS: Array<{ id: HomeBlockId; name: string; note: string }> = [
  { id: 'pas', name: 'Prochain pas', note: 'le geste que tu as choisi, en premier' },
  { id: 'quetes', name: 'Quêtes', note: 'tes objectifs en cours et leurs paliers' },
  { id: 'plateau', name: 'Plateau', note: 'les cinq domaines de vie' },
  { id: 'defi', name: 'Défi 7 jours', note: 'sept scènes courtes, facultatives' },
  { id: 'personnage', name: 'Personnage', note: 'tes points et tes attributs, facultatifs' },
]

/**
 * The starter home, in an order that reads like a path. The surface stays
 * small: the gesture, the quests and the domains. The week and the character
 * are there, hidden, for whoever wants them.
 */
export const DEFAULT_HOME_BLOCKS: HomeBlockId[] = ['pas', 'quetes', 'plateau']

/** The first version's home, shown until the person arranged it. */
const FIRST_HOME_BLOCKS: HomeBlockId[] = ['pas', 'quetes', 'plateau', 'defi', 'personnage']

function isHomeBlock(value: unknown): value is HomeBlockId {
  return HOME_BLOCKS.some((block) => block.id === value)
}

export function normalizeBlocks(raw: unknown): HomeBlockId[] {
  if (!Array.isArray(raw)) return DEFAULT_HOME_BLOCKS
  const kept = [...new Set(raw.filter(isHomeBlock))]
  // A home nobody touched still carries the first version's list: it gets the
  // smaller start. A home already arranged is left exactly as the person left it.
  const untouched = kept.length === FIRST_HOME_BLOCKS.length && kept.every((id, index) => id === FIRST_HOME_BLOCKS[index])
  return untouched ? DEFAULT_HOME_BLOCKS : kept
}

export function emptyQuest(): Quest {
  return {
    goals: [],
    cards: [],
    plays: [],
    firstSteps: [],
    defi: null,
    reviews: {},
    memory: {},
    aspirations: [],
    emblem: 'star',
    blocks: DEFAULT_HOME_BLOCKS,
  }
}

export function makeGoal(input: {
  title: string
  identity: string
  domainId: LifeDomainId
  date: ISODate
  targetDate?: ISODate | null
  nextAction?: string
  steps?: GoalStep[]
}): Goal {
  return {
    id: uid(),
    title: input.title.trim(),
    identity: input.identity.trim(),
    domainId: input.domainId,
    createdAt: input.date,
    targetDate: input.targetDate ?? null,
    nextAction: (input.nextAction ?? '').trim(),
    situation: '',
    nextStep: null,
    attempts: [],
    steps: input.steps ?? [],
    ritual: null,
    status: 'active',
    closedAt: null,
  }
}

/** Drops a quest and everything only it owned. Irreversible. */
export function withoutGoal(quest: Quest, goalId: string): Quest {
  const notionId = goalNotionId(goalId)
  const memory = { ...quest.memory }
  const reviews = { ...(quest.reviews ?? {}) }
  delete memory[notionId]
  delete reviews[goalId]
  return {
    ...quest,
    goals: quest.goals.filter((goal) => goal.id !== goalId),
    cards: quest.cards.filter((card) => card.notionId !== notionId),
    memory,
    reviews,
  }
}

/** A run never plays more than five cards. */
export const PLAYERS_PER_RUN = 5
/** Three cards out of five is a success. */
export const PASS_RATIO = 0.6

/** Rules §8: a run lasts `max(2, round(cards × 0,75))` minutes. */
export function minutesForRun(cards: number): number {
  return Math.max(2, Math.round(cards * 0.75))
}

/** The next cards to play, starting where the previous run stopped. */
export function pickRunCards<T>(cards: T[], playedBefore: number): T[] {
  if (cards.length <= PLAYERS_PER_RUN) return cards
  const start = playedBefore % cards.length
  return Array.from({ length: PLAYERS_PER_RUN }, (_, i) => cards[(start + i) % cards.length]!)
}

export function makeCard(input: {
  notionId: string
  title: string
  question: string
  answer: string
  date: ISODate
}): Card {
  return {
    id: uid(),
    notionId: input.notionId,
    title: input.title,
    question: input.question.trim(),
    answer: input.answer.trim(),
    createdAt: input.date,
  }
}

/** The notion as the épreuve sees it, before the play. */
export type PlaySubject = {
  id: string
  title: string
  state: NotionState
  interval: number
  lastSeen: ISODate | null
  acts: number
}

export type PlayOutcome = {
  quest: Quest
  play: Play
  previous: NotionMemory
  memory: NotionMemory
  audace: number
  won: boolean
  /** Won, but the notion was already met today: practice, not new ground. */
  practiced: boolean
}

const round1 = (n: number) => Math.round(n * 10) / 10

/**
 * The whole épreuve, in one pure call: a win lengthens the interval (× 2,2,
 * mastery from 21 days), a failure sends the notion back to the fog with an
 * interval of 1. Audace is paid once for a first attack, then once a week
 * while the notion is fog.
 *
 * The interval only grows on a day the notion was not already met. Repeating
 * a win the same evening is real practice — it still writes its act and its
 * minutes — but it cannot make the notion hold longer, so four runs in one
 * day can no longer declare it mastered. Mastery means: another day, no help.
 */
export function applyPlay(quest: Quest, notion: PlaySubject, score: { correct: number; total: number }, date: ISODate): PlayOutcome {
  const record = quest.memory[notion.id]
  const previous: NotionMemory = record ?? {
    state: notion.state,
    interval: Math.max(1, notion.interval || 1),
    lastSeen: notion.lastSeen ?? date,
    audace: 0,
    lastAudace: null,
  }
  const total = Math.max(1, score.total)
  const won = score.correct / total >= PASS_RATIO
  // A notion that has never been met has no day behind it; its first win is
  // new ground, even though its fallback `lastSeen` is today.
  const alreadyMetToday = !!record && record.lastSeen === date
  const interval = won
    ? alreadyMetToday
      ? Math.max(2, previous.interval)
      : Math.min(60, Math.max(2, round1(previous.interval * 2.2)))
    : 1
  const state: NotionState = won ? (interval >= 21 ? 'mastered' : 'seen') : 'fog'
  const practiced = won && alreadyMetToday

  const unseen = notion.acts === 0 && !quest.memory[notion.id]
  const fogBefore = notion.state === 'fog'
  const weekSince = !previous.lastAudace || diffDays(date, previous.lastAudace) >= 7
  const audace = unseen ? 6 : fogBefore && weekSince ? 2 : 0

  const memory: NotionMemory = {
    ...previous,
    state,
    interval,
    lastSeen: date,
    audace: previous.audace + audace,
    lastAudace: audace > 0 ? date : previous.lastAudace,
  }
  const play: Play = {
    id: uid(),
    date,
    notionId: notion.id,
    title: notion.title,
    minutes: minutesForRun(total),
    correct: score.correct,
    total,
    result: won ? 'win' : 'fail',
  }

  return {
    quest: { ...quest, plays: [...quest.plays, play], memory: { ...quest.memory, [notion.id]: memory } },
    play,
    previous,
    memory,
    audace,
    won,
    practiced,
  }
}

function normalizeNextStep(raw: unknown): NextStep | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<NextStep>
  if (typeof value.text !== 'string' || !value.text.trim()) return null
  return {
    text: value.text.trim().slice(0, 160),
    why: typeof value.why === 'string' ? value.why.trim().slice(0, 400) : '',
    situation: typeof value.situation === 'string' ? value.situation.trim().slice(0, 90) : '',
    from: value.from === 'own' ? 'own' : 'suggested',
  }
}

function normalizeAttempts(raw: unknown): Attempt[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((attempt) => !!attempt && typeof attempt === 'object')
    .filter(
      (attempt) =>
        typeof attempt.id === 'string' &&
        typeof attempt.date === 'string' &&
        isISODate(attempt.date) &&
        (attempt.outcome === 'worked' || attempt.outcome === 'not-yet'),
    )
    .map((attempt) => ({
      id: attempt.id,
      date: attempt.date,
      gesture: typeof attempt.gesture === 'string' ? attempt.gesture.slice(0, 160) : '',
      note: typeof attempt.note === 'string' ? attempt.note.trim().slice(0, 200) : '',
      outcome: attempt.outcome as AttemptOutcome,
    }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

function normalizeRitual(raw: unknown): Ritual | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<Ritual>
  if (typeof value.title !== 'string' || !value.title.trim()) return null
  const days = (Array.isArray(value.days) ? value.days : []).filter((day): day is ISODate => typeof day === 'string' && isISODate(day))
  const unique = [...new Set(days)].sort()
  return {
    title: value.title.trim(),
    since: typeof value.since === 'string' && isISODate(value.since) ? value.since : (unique[0] ?? ''),
    weekdays: normalizeWeekdays(value.weekdays),
    days: unique,
  }
}

function normalizeSteps(raw: unknown): GoalStep[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((step) => !!step && typeof step === 'object')
    .filter((step) => typeof step.id === 'string' && typeof step.title === 'string' && step.title.trim())
    .map((step) => ({
      id: step.id,
      title: step.title.trim(),
      doneAt: typeof step.doneAt === 'string' ? step.doneAt : null,
    }))
}

/** Fills a save (or an imported file) with defaults; never throws on junk. */
export function normalizeQuest(raw: unknown): Quest {
  if (!raw || typeof raw !== 'object') return emptyQuest()
  const value = raw as Partial<Quest>

  const goals = (Array.isArray(value.goals) ? value.goals : [])
    .filter((g) => !!g && typeof g.id === 'string' && typeof g.title === 'string' && g.title.trim())
    .map((g) => ({
      ...g,
      title: g.title.trim(),
      identity: typeof g.identity === 'string' ? g.identity : '',
      domainId: isLifeDomain(g.domainId) ? g.domainId : DEFAULT_DOMAIN_ID,
      createdAt: typeof g.createdAt === 'string' ? g.createdAt : '',
      targetDate: typeof g.targetDate === 'string' && isISODate(g.targetDate) ? g.targetDate : null,
      nextAction: typeof g.nextAction === 'string' ? g.nextAction.trim() : '',
      situation: typeof g.situation === 'string' ? g.situation.trim().slice(0, 90) : '',
      nextStep: normalizeNextStep(g.nextStep),
      attempts: normalizeAttempts(g.attempts),
      steps: normalizeSteps(g.steps),
      ritual: normalizeRitual(g.ritual),
      status: isGoalStatus(g.status) ? g.status : 'active',
      closedAt: typeof g.closedAt === 'string' ? g.closedAt : null,
    }))

  const cards = (Array.isArray(value.cards) ? value.cards : [])
    .filter((c) => !!c && typeof c.id === 'string' && typeof c.notionId === 'string' && typeof c.question === 'string' && typeof c.answer === 'string')
    .map((c) => ({
      ...c,
      title: typeof c.title === 'string' ? c.title : c.question,
      createdAt: typeof c.createdAt === 'string' ? c.createdAt : '',
    }))

  const plays = (Array.isArray(value.plays) ? value.plays : [])
    .filter(
      (p) =>
        !!p &&
        typeof p.id === 'string' &&
        typeof p.notionId === 'string' &&
        typeof p.date === 'string' &&
        typeof p.minutes === 'number' &&
        (p.result === 'win' || p.result === 'fail'),
    )
    .map((p) => ({
      ...p,
      title: typeof p.title === 'string' ? p.title : '',
      correct: typeof p.correct === 'number' ? p.correct : 0,
      total: typeof p.total === 'number' ? p.total : 0,
    }))

  const memory: Record<string, NotionMemory> = {}
  if (value.memory && typeof value.memory === 'object') {
    for (const [id, entry] of Object.entries(value.memory as Record<string, NotionMemory>)) {
      if (!entry || typeof entry !== 'object') continue
      const state = entry.state
      if (state !== 'fog' && state !== 'seen' && state !== 'mastered') continue
      if (typeof entry.interval !== 'number' || typeof entry.lastSeen !== 'string') continue
      memory[id] = {
        state,
        interval: Math.max(1, entry.interval),
        lastSeen: entry.lastSeen,
        audace: typeof entry.audace === 'number' ? entry.audace : 0,
        lastAudace: typeof entry.lastAudace === 'string' ? entry.lastAudace : null,
      }
    }
  }

  const reviews: Record<string, GoalReview> = {}
  if (value.reviews && typeof value.reviews === 'object') {
    for (const [id, entry] of Object.entries(value.reviews as Record<string, GoalReview>)) {
      if (!entry || typeof entry !== 'object') continue
      if (entry.verdict !== 'advancing' && entry.verdict !== 'blocked') continue
      if (typeof entry.date !== 'string' || !isISODate(entry.date)) continue
      reviews[id] = { date: entry.date, verdict: entry.verdict }
    }
  }

  const aspirations = (Array.isArray(value.aspirations) ? value.aspirations : [])
    .filter((a): a is string => typeof a === 'string')
    .slice(0, 3)

  // One completion per day: an imported file cannot pay twice for the same
  // evening, and the first version's single `firstStep` is still read.
  const legacy = value as Partial<Quest> & { firstStep?: unknown }
  const rawSteps: unknown[] = Array.isArray(value.firstSteps) ? value.firstSteps : legacy.firstStep ? [legacy.firstStep] : []
  const byDate = new Map<string, FirstStep>()
  for (const raw of rawSteps) {
    if (!raw || typeof raw !== 'object') continue
    const step = raw as Partial<FirstStep>
    if (typeof step.date !== 'string' || !isISODate(step.date) || typeof step.text !== 'string' || !step.text.trim()) continue
    byDate.set(step.date, { date: step.date, text: step.text.trim().slice(0, 160) })
  }
  const firstSteps = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))

  return {
    goals,
    focusGoalId: goals.find((goal) => goal.id === value.focusGoalId && goal.status === 'active')?.id,
    cards,
    plays,
    firstSteps,
    defi: normalizeDefi(value.defi),
    reviews,
    memory,
    aspirations,
    emblem: EMBLEMS.includes(value.emblem as Emblem) ? (value.emblem as Emblem) : 'star',
    blocks: normalizeBlocks(value.blocks),
  }
}
