import { useEffect } from 'react'

import type { Item, LogEntry, Settings } from '../data'
import { diffDays, type ISODate } from './dates'
import { addDays } from './dates'
import { streak } from './insights'
import { goalNotionId, isOpenGoal, ritualStillDue, type Goal, type Quest } from './quest'
import { syncPush, type SubscribeInput } from './push'

// A quest that sleeps should be able to say so, once, in a soft voice. This is
// a LOCAL notification: the browser draws it, nothing leaves the phone. It only
// ever runs after the weekly review exists, because a reminder without a
// rendezvous is nagging.

/** Days without a single act before a quest counts as asleep. */
export const DORMANT_DAYS = 12
/** The same quest is never mentioned twice within a week. */
const REPEAT_AFTER_DAYS = 7
/** One reminder a day, whatever the number of sleeping quests. */
const KEY = 'study-planner:dormant-reminded'

export type DormantQuest = { goal: Goal; days: number }

/** The last day the player touched a quest: an act, a palier, a card, a review. */
export function lastQuestActivity(goal: Goal, quest: Quest, items: Item[], log: LogEntry[]): ISODate | null {
  const notionId = goalNotionId(goal.id)
  const itemIds = new Set(items.filter((item) => item.goalId === goal.id).map((item) => item.id))
  let last: ISODate | null = goal.createdAt || null
  const touch = (date: string | null | undefined) => {
    if (date && (!last || date > last)) last = date
  }

  for (const step of goal.steps) touch(step.doneAt)
  for (const day of goal.ritual?.days ?? []) touch(day)
  for (const card of quest.cards) if (card.notionId === notionId) touch(card.createdAt)
  for (const play of quest.plays) if (play.notionId === notionId) touch(play.date)
  for (const entry of log) if (entry.itemId && itemIds.has(entry.itemId)) touch(entry.date)
  touch(quest.reviews[goal.id]?.date)

  return last
}

/**
 * Open, active quests that have not moved for `DORMANT_DAYS`. A paused quest is
 * resting on purpose, so it is left alone.
 */
export function dormantQuests(quest: Quest, items: Item[], log: LogEntry[], today: ISODate): DormantQuest[] {
  return quest.goals
    .filter((goal) => isOpenGoal(goal) && goal.status === 'active')
    .map((goal) => {
      const last = lastQuestActivity(goal, quest, items, log)
      // A quest written today is asleep for zero days, not for ever.
      const since = last ?? goal.createdAt ?? today
      return { goal, days: Math.max(0, diffDays(today, since)) }
    })
    .filter((entry) => entry.days >= DORMANT_DAYS)
    .sort((a, b) => b.days - a.days)
}

/**
 * The first day an open quest will count as asleep, so the server can queue a
 * reminder for it. Only the title and that date leave the device.
 */
export function nextDormantReminder(input: {
  quest: Quest
  items: Item[]
  log: LogEntry[]
  today: ISODate
}): { date: ISODate; goal: Goal } | null {
  const { quest, items, log, today } = input
  const next = quest.goals
    .filter((goal) => isOpenGoal(goal) && goal.status === 'active')
    .map((goal) => {
      const since = lastQuestActivity(goal, quest, items, log) ?? goal.createdAt ?? today
      return { goal, date: addDays(since, DORMANT_DAYS) }
    })
    .sort((a, b) => a.date.localeCompare(b.date))
  return next[0] ?? null
}

type ReminderLog = { date: ISODate | null; goals: Record<string, ISODate> }

/** True when the log already holds study for that day. */
export function studiedOn(log: LogEntry[], date: ISODate): boolean {
  return log.some((entry) => entry.date === date && entry.minutes > 0)
}

/** Minutes to add to UTC to get this device's local time. */
export function localOffset(): number {
  return -new Date().getTimezoneOffset()
}

/** The first session still to do today, the one a reminder should name. */
export function todayPlan(items: Item[], today: ISODate): { title: string; minutes: number } | null {
  const session = items
    .filter((item) => item.kind === 'session' && item.date === today && !item.done)
    .sort((a, b) => a.order - b.order)[0]
  return session ? { title: session.title, minutes: session.minutes } : null
}

/** The tests still ahead, soonest first: the Worker announces J-3 and J-1. */
export function nextExams(items: Item[], today: ISODate): Array<{ title: string; date: ISODate }> {
  return items
    .filter((item) => item.kind === 'test' && item.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3)
    .map((item) => ({ title: item.title, date: item.date }))
}

/**
 * The sentence the daily nudge shows. It is refreshed on every open, so the
 * session it names, the number of days and the minutes still missing are the
 * real ones.
 */
export function dailyNudgeBody(input: {
  log: LogEntry[]
  today: ISODate
  goalMinutes: number
  plan?: { title: string; minutes: number } | null
  /** The ritual still to do today, when today is one of its days. */
  ritual?: { title: string } | null
}): string {
  const { log, today, goalMinutes, plan, ritual } = input
  const { days } = streak(log, today)
  const minutes = log.filter((entry) => entry.date === today).reduce((sum, entry) => sum + entry.minutes, 0)
  const left = Math.max(1, Math.round(goalMinutes) - Math.round(minutes))
  // The session is the reason to come back; the streak is the reason to stay.
  const head = plan ? `« ${plan.title} » · ${plan.minutes} min.` : null
  const line =
    days >= 2
      ? `${days} jours d’affilée. ${left} min suffisent pour ne pas casser la série.`
      : days === 1
        ? `Ta série t’attend. ${left} min et elle continue.`
        : `${left} min aujourd’hui et ta série démarre.`
  // The ritual goes first: it is the one gesture planned for this evening, and
  // it must survive the shortening below.
  const marks = [ritual ? `Rituel : « ${ritual.title} ».` : null, head, line].filter(Boolean)
  const body = marks.join(' ')
  return body.length > 160 ? `${body.slice(0, 157)}…` : body
}

/** True when this page was opened by tapping a notification. */
function cameFromPush(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('from') === 'push'
  } catch {
    return false
  }
}

function readLog(): ReminderLog {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { date: null, goals: {} }
    const parsed = JSON.parse(raw) as Partial<ReminderLog>
    return {
      date: typeof parsed.date === 'string' ? parsed.date : null,
      goals: parsed.goals && typeof parsed.goals === 'object' ? (parsed.goals as Record<string, ISODate>) : {},
    }
  } catch {
    return { date: null, goals: {} }
  }
}

function writeLog(value: ReminderLog) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // Storage blocked: the reminder may repeat later, which is harmless.
  }
}

/** True when the browser can actually draw a notification right now. */
export function notificationsReady(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
}

function iconUrl() {
  return `${import.meta.env.BASE_URL}pwa-192-v2.png`
}

async function notify(title: string, body: string) {
  const options: NotificationOptions = { body, icon: iconUrl(), tag: 'quest-endormie', lang: 'fr' }
  // The service worker's notification survives the tab being in the
  // background on Android, where the constructor is not available at all.
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration()
      if (registration) {
        await registration.showNotification(title, options)
        return
      }
    } catch {
      // Fall through to the page's own notification.
    }
  }
  try {
    const notification = new Notification(title, options)
    notification.onclick = () => {
      window.focus()
      notification.close()
    }
  } catch {
    // No way to draw it: silence is better than an error inside the app.
  }
}

/**
 * True once a real gesture was written: a point after a pas, a first step, a
 * palier ticked, or one day of a ritual.
 */
export function hasFirstGesture(quest: Quest): boolean {
  return (
    quest.firstSteps.length > 0 ||
    quest.goals.some(
      (goal) =>
        goal.attempts.length > 0 ||
        goal.steps.some((step) => step.doneAt !== null) ||
        (goal.ritual?.days.length ?? 0) > 0,
    )
  )
}

/** True when a session, a test or a ritual is still planned today or later. */
export function hasPlannedSession(items: Item[], today: ISODate): boolean {
  return items.some((item) => !item.done && item.date >= today)
}

/**
 * The sleeping-quest reminder has something to say once a first gesture
 * exists, or once a session is planned. Before that, it could only name a
 * quest nobody has started. The daily nudge and the evening catch-up do not
 * depend on this rule: they invite the first gesture.
 */
export function dormantAllowed(input: { quest: Quest; items: Item[]; today: ISODate }): boolean {
  const { quest, items, today } = input
  return hasFirstGesture(quest) || hasPlannedSession(items, today)
}

/**
 * Reminds at most once a day, and about one quest, when at least one has been
 * silent for twelve days. Returns the quest it spoke about, or null.
 */
export function maybeRemind(input: {
  quest: Quest
  items: Item[]
  log: LogEntry[]
  settings: Settings
  today: ISODate
}): DormantQuest | null {
  const { quest, items, log, settings, today } = input
  if (!settings.remindDormant || !notificationsReady()) return null
  if (!dormantAllowed({ quest, items, today })) return null

  const dormant = dormantQuests(quest, items, log, today)
  if (dormant.length === 0) return null

  const seen = readLog()
  if (seen.date === today) return null

  const eligible = dormant.find((entry) => {
    const last = seen.goals[entry.goal.id]
    return !last || diffDays(today, last) >= REPEAT_AFTER_DAYS
  })
  if (!eligible) return null

  writeLog({ date: today, goals: { ...seen.goals, [eligible.goal.id]: today } })
  void notify('Ta quête dort', `« ${eligible.goal.title} » n’a pas bougé depuis ${eligible.days} jours.`)
  return eligible
}

/**
 * What one open hands to the Worker. The sleeping-quest date waits for a first
 * gesture or a planned session; the daily hour and the evening catch-up are
 * sent from day one, so someone with nothing written yet still gets them.
 */
export function reminderSyncInput(input: {
  quest: Quest
  items: Item[]
  log: LogEntry[]
  settings: Settings
  today: ISODate
}): SubscribeInput {
  const { quest, items, log, settings, today } = input
  const next = nextDormantReminder({ quest, items, log, today })
  const plan = todayPlan(items, today)
  const ritual = ritualStillDue(quest, today)
  const allowed = dormantAllowed({ quest, items, today })
  return {
    remindOn: settings.remindDormant && allowed ? (next?.date ?? null) : null,
    title: 'Ta quête dort',
    body: next ? `« ${next.goal.title} » n’a pas bougé depuis ${DORMANT_DAYS} jours.` : '',
    // A ritual to do today is where a tap should land.
    url: ritual ? `/epreuve/${encodeURIComponent(goalNotionId(ritual.goal.id))}` : '/planning',
    dailyHour: settings.remindDaily ? settings.remindHour : null,
    tzOffset: localOffset(),
    dailyBody: dailyNudgeBody({ log, today, goalMinutes: settings.dailyGoal, plan, ritual }),
    dailyBodyOn: today,
    studiedOn: studiedOn(log, today) ? today : null,
    catchUpHour: settings.remindCatchUp ? settings.catchUpHour : null,
    exams: nextExams(items, today),
    // The day this device is alive: the Worker counts the silent days from it.
    seenOn: today,
    // Sent only when the page really came from a notification, so the
    // server keeps the day it already knows.
    ...(cameFromPush() ? { openedFromPushOn: today } : {}),
  }
}

/**
 * Runs the check when the app opens and whenever it comes back to the front.
 * A closed app gets no reminder: there is no server, by design.
 */
export function useDormantReminder(input: {
  quest: Quest
  items: Item[]
  log: LogEntry[]
  settings: Settings
  today: ISODate
}) {
  const { quest, items, log, settings, today } = input
  // The Worker is synced on every open, even with both switches off: that is
  // how a cancelled reminder actually leaves the server queue. Only the keys we
  // send change, so the other reminder keeps its date.
  useEffect(() => {
    let alive = true
    const run = () => {
      if (!alive) return
      maybeRemind({ quest, items, log, settings, today })
      // Hand the next sleeping date and the daily hour to the Worker; a cron
      // speaks even when the app is closed. Nothing to queue if the host has
      // no Worker.
      void syncPush(reminderSyncInput({ quest, items, log, settings, today }))
    }
    run()
    const onVisible = () => {
      if (document.visibilityState === 'visible') run()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [quest, items, log, settings, today])
}
