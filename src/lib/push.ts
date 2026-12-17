// Server-side reminders: the device subscribes to its browser's push service
// and tells our Worker the day a sleeping quest should be mentioned. The Worker
// sends it with a cron, so the reminder arrives with the app closed.
//
// Everything here is optional by construction: with no Worker reachable at all,
// the calls fail quietly and the local reminder in reminder.ts remains the only
// one. Nothing about the plan leaves the device.

export type PushStatus = 'unsupported' | 'unconfigured' | 'denied' | 'off' | 'on'

export type PushOutcome = { ok: true } | { ok: false; reason: string }

const base = () => import.meta.env.BASE_URL.replace(/\/+$/, '')

/**
 * Where the Worker lives. Served by the Worker itself, the calls stay
 * same-origin. Served by a static host — Vercel, GitHub Pages, the local
 * preview — they go to the deployed Worker, so the reminders work there too.
 * `VITE_PUSH_API` points at another deployment without touching the code.
 */
const DEPLOYED_WORKER = 'https://study-planner.sombremael.workers.dev'

function workerOrigin(): string {
  if (typeof window === 'undefined') return ''
  const { hostname } = window.location
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
  if (local || hostname.endsWith('.workers.dev')) return ''
  return import.meta.env.VITE_PUSH_API ?? DEPLOYED_WORKER
}

function api(path: string) {
  const origin = workerOrigin()
  return origin ? `${origin}/api/push${path}` : `${base()}/api/push${path}`
}

export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

/** VAPID keys are base64url; PushManager wants bytes. */
function toBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  try {
    return (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.ready)
  } catch {
    return null
  }
}

/** The public VAPID key, or null when this host has no Worker behind it. */
export async function serverKey(): Promise<string | null> {
  try {
    const res = await fetch(api('/key'))
    if (!res.ok) return null
    const data = (await res.json()) as { key?: string }
    return typeof data.key === 'string' && data.key ? data.key : null
  } catch {
    return null
  }
}

/** What the settings switch should say right now. */
export async function pushStatus(): Promise<PushStatus> {
  if (!pushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const reg = await registration()
  const existing = await reg?.pushManager.getSubscription()
  if (!existing) return (await serverKey()) ? 'off' : 'unconfigured'
  return 'on'
}

export type SubscribeInput = {
  /** YYYY-MM-DD, or null to clear the sleeping-quest queue. Omit to leave it be. */
  remindOn?: string | null
  title?: string
  body?: string
  url?: string
  /** Local hour of the daily nudge, or null to turn it off. */
  dailyHour?: number | null
  /** Minutes to add to UTC to get the device's local time. */
  tzOffset?: number
  /** The sentence the daily nudge shows; refreshed on every open. */
  dailyBody?: string
  /** The day that sentence was written, so a stale one is never shown. */
  dailyBodyOn?: string
  /** The day already studied, so the nudge is skipped that day. */
  studiedOn?: string | null
  /** The day this device last opened the app, which drives the win-back. */
  seenOn?: string | null
  /** Set when the app was opened from a notification, to count the return. */
  openedFromPushOn?: string | null
  /** Local hour of the evening catch-up, or null to turn it off. */
  catchUpHour?: number | null
  /** The exams to announce, three days out and the evening before. */
  exams?: Array<{ title: string; date: string }>
}

  /**
   * Stores (or refreshes) this device's subscription and its next reminder.
   * Only the keys passed are changed; the server keeps the rest, so cutting one
   * reminder never empties the other's queue.
   */
export async function syncPush(input: SubscribeInput): Promise<boolean> {
  const reg = await registration()
  const subscription = await reg?.pushManager.getSubscription()
  if (!subscription) return false
  try {
    const res = await fetch(api('/subscribe'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...subscription.toJSON(), ...input }),
    })
    return res.ok
  } catch {
    return false
  }
}

/** Asks permission and subscribes; must be called from a real click. */
export async function enablePush(): Promise<PushOutcome> {
  if (!pushSupported()) return { ok: false, reason: 'Ce navigateur ne sait pas recevoir de rappels.' }

  const key = await serverKey()
  if (!key) return { ok: false, reason: 'Les rappels serveur ne sont pas déployés sur cet hébergement.' }

  if (Notification.permission !== 'granted') {
    // Some browsers leave the prompt pending instead of answering.
    const permission = await new Promise<string>((resolve) => {
      const timer = window.setTimeout(() => resolve('timeout'), 6000)
      Notification.requestPermission()
        .then((value) => {
          window.clearTimeout(timer)
          resolve(value)
        })
        .catch(() => {
          window.clearTimeout(timer)
          resolve('denied')
        })
    })
    if (permission === 'timeout') return { ok: false, reason: 'Le navigateur n’a pas répondu. Réessaie depuis l’app installée.' }
    if (permission !== 'granted') return { ok: false, reason: 'Le navigateur a refusé. Autorise les notifications pour ce site.' }
  }

  const reg = await registration()
  if (!reg) return { ok: false, reason: 'Le service worker n’est pas encore prêt. Réessaie dans un instant.' }

  const bytes = toBytes(key)
  let subscription = await reg.pushManager.getSubscription()
  // A subscription made with an older key cannot receive our messages.
  const current = subscription?.options?.applicationServerKey
  if (subscription && current && new Uint8Array(current).join() !== bytes.join()) {
    await subscription.unsubscribe()
    subscription = null
  }
  try {
    subscription ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })
  } catch {
    return { ok: false, reason: 'Le navigateur n’a pas créé d’abonnement aux notifications.' }
  }
  return { ok: true }
}

/** Forgets this device server-side, then in the browser. */
export async function disablePush(): Promise<void> {
  const reg = await registration()
  const subscription = await reg?.pushManager.getSubscription()
  if (!subscription) return
  try {
    await fetch(api('/subscribe'), {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription.toJSON()),
    })
  } catch {
    // The row is harmless; the subscription below is what actually silences it.
  }
  await subscription.unsubscribe().catch(() => {})
}

/** Sends one notification now, from the same path the cron uses. */
export async function sendTestPush(): Promise<PushOutcome> {
  const reg = await registration()
  const subscription = await reg?.pushManager.getSubscription()
  if (!subscription) return { ok: false, reason: 'Active d’abord les rappels.' }
  try {
    const res = await fetch(api('/test'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription.toJSON()),
    })
    if (res.ok) return { ok: true }
    const data = (await res.json().catch(() => null)) as { error?: string } | null
    return { ok: false, reason: data?.error ?? 'L’envoi a échoué.' }
  } catch {
    return { ok: false, reason: 'Impossible de joindre le serveur de rappels.' }
  }
}
