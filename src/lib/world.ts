import type { Item, LogEntry } from '../data'
import { DEFI_TITLE } from './defi'
import { addDays, type ISODate } from './dates'
import { DEFAULT_DOMAIN_ID, LIFE_DOMAINS, goalIdFromNotion, goalNotionId, isOpenGoal, type Card, type Play, type Quest, type QuizResult } from './quest'

// The v2 world. Its zones are LIFE DOMAINS, not school subjects: a goal picks
// the part of life it belongs to, and the map is the shape of that life. The
// planner's own notions are kept underneath, in one "terrain" zone, because
// they are real acts even when they are not part of a quest.
//
// - an ACT is real work: a log entry (ticked session or focus time), a session
//   ticked in an older save that never wrote a log line, or an épreuve;
// - a NOTION is a title that was actually worked on, inside one zone;
// - a GOAL is a notion in the domain it chose.

/** Titles that say "I worked" but not "on what". Normalised before comparing. */
const GENERIC_TITLES = new Set([
  '',
  'reviser',
  'revision',
  'revisions',
  'revoir',
  'etude',
  'etudes',
  'travail',
  'cours',
  'lecture',
  'apprendre',
  'fiche',
  'fiches',
  'exercice',
  'exercices',
  'annale',
  'annales',
  'controle',
  'dm',
])

/** "LES ACCORDS DE YALTA " → "les-accords-de-yalta". No fuzzy matching. */
export function normalizeTitle(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function isUsefulTitle(raw: string | null | undefined): boolean {
  if (!raw) return false
  const slug = normalizeTitle(raw)
  if (!slug) return false
  return !GENERIC_TITLES.has(slug)
}

const capitalize = (raw: string) => raw.charAt(0).toUpperCase() + raw.slice(1)

export type NotionState = 'fog' | 'seen' | 'mastered'

export type Notion = {
  id: string
  zoneId: string
  title: string
  /** Set when the notion is a quest forged from an objective. */
  goalId: string | null
  state: NotionState
  /** Days a notion is expected to hold, from the spaced encounters. */
  interval: number
  lastSeen: ISODate | null
  /** The last day it was really worked on, whatever the interval says. */
  practicedOn: ISODate | null
  /** Day it must be met again: last encounter + 1.5 × interval. */
  due: ISODate | null
  acts: number
  minutes: number
  /** Questions written for it, oldest first. */
  cards: Card[]
  /** The last épreuve played on it, if any. */
  lastResult: QuizResult | null
}

export type Zone = {
  id: string
  name: string
  color: string | null
  icon: string | null
  /** A life domain, or the planner's legacy ground beneath the map. */
  origin: 'domain' | 'terrain'
  notions: Notion[]
  /** Every notion in it is mastered: the zone is lit end to end. */
  lit: boolean
}

export type Acte = {
  id: string
  zoneId: string
  notionId: string | null
  date: ISODate
  minutes: number
  title: string | null
  source: 'planner' | 'epreuve' | 'palier' | 'premier-pas' | 'defi'
}

export type Attributes = {
  savoir: number
  memoire: number
  concentration: number
  discipline: number
  audace: number
}

export type World = {
  zones: Zone[]
  acts: Acte[]
  attributes: Attributes
  sum: number
  level: number
  /** Fill of the level bar, 0–1. */
  progress: number
  counts: {
    zones: number
    notions: number
    mastered: number
    seen: number
    fog: number
    acts: number
    minutes: number
    days: number
    goals: number
    /** Quests closed (achieved or abandoned): archived, off the map. */
    goalsClosed: number
    cards: number
    plays: number
  }
  firstDay: ISODate | null
  /** True once there is at least one act to read. */
  started: boolean
}

export type WorldInput = { items: Item[]; log: LogEntry[]; quest?: Quest }

const TERRAIN_ID = 'terrain'
/** A planned session this far ahead is a place on the map, no further. */
const FOG_HORIZON_DAYS = 14
const LEVEL_STEP = 25

const STATE_RANK: Record<NotionState, number> = { mastered: 0, seen: 1, fog: 2 }

export function deriveWorld(input: WorldInput, today: ISODate): World {
  const zones = new Map<string, Zone>()
  for (const domain of LIFE_DOMAINS) {
    const zone: Zone = {
      id: domain.id,
      name: domain.name,
      color: domain.color,
      icon: domain.icon,
      origin: 'domain',
      notions: [],
      lit: false,
    }
    zones.set(zone.id, zone)
  }

  // Objectives are the quests the world is made of. Each one sits in the
  // domain it chose, until it is closed: an archived quest keeps its cards in
  // the save, not on the map.
  const goals = input.quest?.goals ?? []
  const openGoals = goals.filter(isOpenGoal)
  const goalById = new Map(openGoals.map((goal) => [goal.id, goal]))

  /** The zone of a domain. Reading a save already validated the id. */
  const domainZone = (id: string): Zone => zones.get(id) ?? zones.get(DEFAULT_DOMAIN_ID)!

  // Everything the planner worked on without belonging to a goal keeps its
  // acts, but sits in one shared ground instead of a zone per subject.
  const terrainZone = (): Zone => {
    let zone = zones.get(TERRAIN_ID)
    if (!zone) {
      zone = { id: TERRAIN_ID, name: 'Ton terrain', color: '#94a3a2', icon: null, origin: 'terrain', notions: [], lit: false }
      zones.set(TERRAIN_ID, zone)
    }
    return zone
  }

  /** The goal a notion id stands for, when it stands for one at all. */
  const goalOf = (notionId: string) => {
    const goalId = goalIdFromNotion(notionId)
    return goalId === null ? undefined : goalById.get(goalId)
  }

  // A quest lives in its goal's current domain, so moving a goal carries its
  // cards and its épreuves along; no zone is ever stored on them. Everything
  // else is the planner's ground: a domain only ever holds quests.
  const zoneForNotion = (notionId: string): Zone => {
    const goal = goalOf(notionId)
    return goal ? domainZone(goal.domainId) : terrainZone()
  }

  // A goal that was removed must not come back through its old cards or plays.
  const retiredGoal = (notionId: string) => goalIdFromNotion(notionId) !== null && !goalOf(notionId)

  /** A place on the planner's ground: one per title. */
  const notionKey = (zoneId: string, title: string) => `notion:${zoneId}:${normalizeTitle(title)}`
  /** The notion a card or a play lands on: its quest, or its place on the ground. */
  const notionIdFor = (notionId: string, title: string) => (goalOf(notionId) ? notionId : notionKey(TERRAIN_ID, title))

  const itemById = new Map(input.items.map((item) => [item.id, item]))
  const loggedItems = new Set<string>()
  const acts: Acte[] = []

  for (const entry of input.log) {
    if (entry.minutes <= 0 || entry.date > today) continue
    if (entry.itemId) loggedItems.add(entry.itemId)
    const item = entry.itemId ? itemById.get(entry.itemId) : undefined
    // Sitting a test is not study time.
    if (item?.kind === 'test') continue
    // A session can serve a quest: its act lands on the goal, never on the
    // ground. A session of a closed quest leaves the map with it.
    const goal = item?.goalId ? goalById.get(item.goalId) : undefined
    if (item?.goalId && !goal) continue
    acts.push({
      id: `log:${entry.id}`,
      zoneId: goal ? zoneForNotion(goalNotionId(goal.id)).id : terrainZone().id,
      notionId: goal ? goalNotionId(goal.id) : null,
      date: entry.date,
      minutes: entry.minutes,
      title: item && isUsefulTitle(item.title) ? item.title.trim() : null,
      source: 'planner',
    })
  }

  // Saves from before the focus timer (or a hand-edited import) can hold a
  // ticked session with no log line. The tick itself is the evidence.
  for (const item of input.items) {
    if (item.kind !== 'session' || !item.done) continue
    if (loggedItems.has(item.id) || item.date > today) continue
    const minutes = Math.max(0, item.minutes)
    if (minutes <= 0) continue
    const goal = item.goalId ? goalById.get(item.goalId) : undefined
    if (item.goalId && !goal) continue
    acts.push({
      id: `done:${item.id}`,
      zoneId: goal ? zoneForNotion(goalNotionId(goal.id)).id : terrainZone().id,
      notionId: goal ? goalNotionId(goal.id) : null,
      date: item.date,
      minutes,
      title: isUsefulTitle(item.title) ? item.title.trim() : null,
      source: 'planner',
    })
  }

  // What the épreuve wrote: one act per run, already named.
  for (const play of input.quest?.plays ?? []) {
    if (play.minutes <= 0 || play.date > today) continue
    if (retiredGoal(play.notionId)) continue
    acts.push({
      id: `play:${play.id}`,
      zoneId: zoneForNotion(play.notionId).id,
      notionId: play.title.trim() ? notionIdFor(play.notionId, play.title) : play.notionId,
      date: play.date,
      minutes: play.minutes,
      title: null,
      source: 'epreuve',
    })
  }

  // The first step is an act in its own right: it happened, it is not study
  // time, and a world where nothing happened is what it exists to replace.
  // Zero minutes on purpose — the personnage moves, the stopwatch does not.
  for (const step of input.quest?.firstSteps ?? []) {
    if (!step.text.trim() || step.date > today) continue
    acts.push({
      id: `first:${step.date}`,
      zoneId: terrainZone().id,
      notionId: null,
      date: step.date,
      minutes: 0,
      title: step.text.trim(),
      source: 'premier-pas',
    })
  }

  // A solved day of the seven-day path is the same kind of act: one scene
  // answered, no minutes invented, and the map remembers the day it happened.
  for (const day of input.quest?.defi?.days ?? []) {
    if (day.date > today) continue
    acts.push({
      id: `defi:${day.day}:${day.date}`,
      zoneId: terrainZone().id,
      notionId: null,
      date: day.date,
      minutes: 0,
      title: DEFI_TITLE,
      source: 'defi',
    })
  }

  // A ticked palier is real work too: it counts as an act, without minutes,
  // so a quest can move before it has a single card.
  for (const goal of openGoals) {
    for (const step of goal.steps) {
      if (!step.doneAt || step.doneAt > today) continue
      acts.push({
        id: `step:${step.id}`,
        zoneId: zoneForNotion(goalNotionId(goal.id)).id,
        notionId: goalNotionId(goal.id),
        date: step.doneAt,
        minutes: 0,
        title: step.title,
        source: 'palier',
      })
    }
  }

  // A ritual day counts the same way, every day it was ticked.
  for (const goal of openGoals) {
    for (const day of goal.ritual?.days ?? []) {
      if (day > today) continue
      acts.push({
        id: `ritual:${goal.id}:${day}`,
        zoneId: zoneForNotion(goalNotionId(goal.id)).id,
        notionId: goalNotionId(goal.id),
        date: day,
        minutes: 0,
        title: goal.ritual!.title,
        source: 'palier',
      })
    }
  }

  acts.sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)))

  const byId = new Map<string, Notion>()
  const ensureNotion = (zone: Zone, title: string, id?: string, goalId?: string): Notion => {
    const key = id ?? notionKey(zone.id, title)
    const existing = byId.get(key)
    if (existing) return existing
    const notion: Notion = {
      id: key,
      zoneId: zone.id,
      title: capitalize(title),
      goalId: goalId ?? null,
      state: 'fog',
      interval: 0,
      lastSeen: null,
      practicedOn: null,
      due: null,
      acts: 0,
      minutes: 0,
      cards: [],
      lastResult: null,
    }
    byId.set(key, notion)
    zone.notions.push(notion)
    return notion
  }

  // One quest per objective, in the domain it chose, with no acts behind it
  // yet: the fog is the whole point. Cards and épreuves will fill it in.
  for (const goal of openGoals) ensureNotion(domainZone(goal.domainId), goal.title, goalNotionId(goal.id), goal.id)

  type Group = { zone: Zone; title: string; dates: Set<ISODate>; minutes: number; acts: number }
  const groups = new Map<string, Group>()
  const keyOf = (zoneId: string, title: string) => `${zoneId}::${normalizeTitle(title)}`

  for (const act of acts) {
    if (!act.title || act.notionId) continue
    const key = keyOf(act.zoneId, act.title)
    let group = groups.get(key)
    if (!group) {
      const zone = zones.get(act.zoneId)!
      group = { zone, title: capitalize(act.title), dates: new Set(), minutes: 0, acts: 0 }
      groups.set(key, group)
    }
    group.dates.add(act.date)
    group.minutes += act.minutes
    group.acts += 1
  }

  const notionIdByKey = new Map<string, string>()
  for (const [key, group] of groups) {
    const encounters = group.dates.size
    // A notion met once is thought to hold about two days; each spaced
    // encounter multiplies the interval by 2.2 (rules §6). Four encounters
    // (2 → 4.4 → 9.7 → 21.3) reach mastery.
    const interval = Math.min(60, 2 * 2.2 ** Math.max(0, encounters - 1))
    const dates = [...group.dates].sort()
    const notion = ensureNotion(group.zone, group.title)
    notion.state = interval >= 21 ? 'mastered' : 'seen'
    notion.interval = Math.round(interval * 10) / 10
    notion.lastSeen = dates[dates.length - 1] ?? null
    notionIdByKey.set(key, notion.id)
  }

  // A card or a past épreuve proves the notion exists, even when the old
  // session that named it has since been deleted. Both are filed under the
  // notion they actually land on, so a card written under an old subject
  // meets the acts gathered on the ground, and its folder is not left empty.
  const cardsByNotion = new Map<string, Card[]>()
  const lastPlayByNotion = new Map<string, Play>()
  for (const card of input.quest?.cards ?? []) {
    if (retiredGoal(card.notionId)) continue
    const title = card.title.trim() || card.question.trim()
    if (!title) continue
    const { id } = ensureNotion(zoneForNotion(card.notionId), title, notionIdFor(card.notionId, title))
    const list = cardsByNotion.get(id) ?? []
    list.push(card)
    cardsByNotion.set(id, list)
  }
  for (const play of input.quest?.plays ?? []) {
    if (retiredGoal(play.notionId) || !play.title.trim()) continue
    const { id } = ensureNotion(zoneForNotion(play.notionId), play.title, notionIdFor(play.notionId, play.title))
    const previous = lastPlayByNotion.get(id)
    if (!previous || play.date >= previous.date) lastPlayByNotion.set(id, play)
  }

  for (const act of acts) {
    if (!act.title || act.notionId) continue
    act.notionId = notionIdByKey.get(keyOf(act.zoneId, act.title)) ?? null
  }

  // A planned session is not knowledge, but its title is a real place to
  // discover: keep it as fog, with no date and no act behind it.
  const horizon = addDays(today, FOG_HORIZON_DAYS)
  for (const item of input.items) {
    if (item.kind !== 'session' || item.done) continue
    if (item.date <= today || item.date > horizon) continue
    if (!isUsefulTitle(item.title)) continue
    // A session planned for a quest is not a place on the ground: the quest
    // already holds it, and its title is the quest's own name.
    if (item.goalId && goalById.has(item.goalId)) continue
    ensureNotion(terrainZone(), item.title.trim())
  }

  const memory = input.quest?.memory ?? {}
  for (const notion of byId.values()) {
    const own = acts.filter((act) => act.notionId === notion.id)
    notion.acts = own.length
    notion.minutes = own.reduce((total, act) => total + act.minutes, 0)
    notion.practicedOn = own.length ? own[own.length - 1]!.date : null
    notion.cards = cardsByNotion.get(notion.id) ?? []
    notion.lastResult = lastPlayByNotion.get(notion.id)?.result ?? null
    // Work really done on a quest (a session, a palier) is proof it is no
    // longer unborn, even before the first épreuve.
    if (notion.goalId && notion.state === 'fog' && !memory[notion.id] && own.length > 0) {
      notion.state = 'seen'
      notion.interval = 2
      notion.lastSeen = own[own.length - 1]?.date ?? today
    }
  }

  // The épreuve's memory wins over what the old acts suggest. Forgetting is
  // applied here, once: a notion past 1.5 × interval falls back a step and its
  // last encounter becomes today (rules §6). Notions the épreuve has never
  // touched keep the interval their history implies, so a migration day does
  // not blank the whole map.
  for (const notion of byId.values()) {
    const record = memory[notion.id]
    if (!record) continue
    let { state, interval } = record
    if (state !== 'fog') {
      const due = addDays(record.lastSeen, Math.max(1, Math.round(interval * 1.5)))
      if (due < today) {
        state = state === 'mastered' ? 'seen' : 'fog'
        interval = Math.max(1, Math.round((interval / 2) * 10) / 10)
        notion.lastSeen = today
      } else {
        notion.lastSeen = record.lastSeen
      }
    } else {
      notion.lastSeen = record.lastSeen
    }
    notion.state = state
    notion.interval = interval
  }

  for (const notion of byId.values()) {
    notion.due =
      notion.state !== 'fog' && notion.lastSeen ? addDays(notion.lastSeen, Math.max(1, Math.round(notion.interval * 1.5))) : null
  }

  // Domains in their declared order, the planner's ground after them: zones
  // are created that way, so insertion order is the map's order. A zone with
  // no notion is left out, an unopened domain being a closed door and not a
  // stretch of map. Every notion lives in a zone, so none can be lost here.
  const ordered = [...zones.values()].filter((zone) => zone.notions.length > 0)
  for (const zone of ordered) {
    zone.notions.sort((a, b) => {
      if (a.state !== b.state) return STATE_RANK[a.state] - STATE_RANK[b.state]
      if (a.lastSeen !== b.lastSeen) return (b.lastSeen ?? '').localeCompare(a.lastSeen ?? '')
      return a.title.localeCompare(b.title, 'fr')
    })
    zone.lit = zone.notions.length > 0 && zone.notions.every((notion) => notion.state === 'mastered')
  }

  // Attributes. Savoir and Mémoire come from the notions; Concentration from
  // the last two weeks; Discipline from the days worked; Audace from the
  // assault of the fog. Discipline and Audace never go down.
  const notions = ordered.flatMap((zone) => zone.notions)
  const mastered = notions.filter((n) => n.state === 'mastered').length
  const seen = notions.filter((n) => n.state === 'seen').length
  const fog = notions.filter((n) => n.state === 'fog').length

  const savoir = Math.min(100, Math.floor(6 * mastered + 1.5 * seen))
  const memoire = Math.min(
    100,
    Math.floor(2 * notions.filter((n) => n.state !== 'fog').reduce((total, n) => total + Math.min(4, n.interval / 7), 0)),
  )

  const windowStart = addDays(today, -13)
  const minutesPerDay = new Map<ISODate, number>()
  const actsPerDay = new Map<ISODate, number>()
  let minutes = 0
  for (const act of acts) {
    minutes += act.minutes
    actsPerDay.set(act.date, (actsPerDay.get(act.date) ?? 0) + 1)
    if (act.date < windowStart) continue
    minutesPerDay.set(act.date, (minutesPerDay.get(act.date) ?? 0) + act.minutes)
  }
  const recent = [...minutesPerDay.values()].reduce((total, m) => total + Math.min(120, m), 0)
  const concentration = Math.min(100, Math.round(recent / 6))

  let discipline = 0
  for (const count of actsPerDay.values()) {
    discipline += count === 1 ? 2 : count === 2 ? 3 : 4
  }
  discipline = Math.min(100, discipline)

  const audace = Math.min(100, Object.values(memory).reduce((total, entry) => total + (entry?.audace ?? 0), 0))

  const attributes: Attributes = { savoir, memoire, concentration, discipline, audace }
  const sum = savoir + memoire + concentration + discipline + audace
  const days = [...actsPerDay.keys()].sort()

  return {
    zones: ordered,
    acts,
    attributes,
    sum,
    level: Math.min(21, 1 + Math.floor(sum / LEVEL_STEP)),
    progress: (sum % LEVEL_STEP) / LEVEL_STEP,
    counts: {
      zones: ordered.length,
      notions: notions.length,
      mastered,
      seen,
      fog,
      acts: acts.length,
      minutes,
      days: days.length,
      goals: openGoals.length,
      goalsClosed: goals.length - openGoals.length,
      cards: input.quest?.cards.length ?? 0,
      plays: input.quest?.plays.length ?? 0,
    },
    firstDay: days[0] ?? null,
    started: acts.length > 0 || openGoals.length > 0,
  }
}
