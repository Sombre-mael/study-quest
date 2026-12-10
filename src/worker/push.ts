import { buildPushPayload, type PushSubscription } from '@block65/webcrypto-web-push'

// Web Push from the Worker. The browser's push service delivers the message
// even when the app is closed; the app itself never uploads its quest data,
// only the sentence to show and the day to show it.

export type Env = {
  ASSETS: Fetcher
  /** Subscriptions and their queued reminder. */
  DB: D1Database
  /** `mailto:` or `https:` contact the push services can reach. */
  VAPID_SUBJECT: string
  /** The pair the app signs with; the public half is also what devices subscribe to. */
  VAPID_PUBLIC_KEY: string
  VAPID_PRIVATE_KEY: string
  /** Neon Postgres connection string, pooled. Absent = accounts are off. */
  DATABASE_URL: string
}

export type PushTarget = {
  endpoint: string
  p256dh: string
  auth: string
}

export type PushMessage = {
  title: string
  body: string
  url?: string
  /** Groups notifications of the same kind, so a new one replaces the old. */
  tag?: string
  /**
   * A short buzz pattern, in milliseconds (on, off, on…). Android plays it;
   * other browsers ignore it silently. A web notification cannot carry a sound
   * of its own, so this is the only "voice" the platform allows.
   */
  vibrate?: number[]
}

/** Signs and encrypts one message, then hands it to the browser's push service. */
export async function sendPush(env: Env, target: PushTarget, message: PushMessage) {
  if (!env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY) {
    throw new Error('Clés VAPID absentes : lance scripts/generate-vapid.mjs')
  }
  const subscription: PushSubscription = {
    endpoint: target.endpoint,
    expirationTime: null,
    keys: { p256dh: target.p256dh, auth: target.auth },
  }
  const payload = await buildPushPayload(
    {
      data: { ...message, tag: message.tag ?? 'quest-endormie' },
      // A day of tolerance: a reminder is not worth queueing for longer.
      options: { ttl: 60 * 60 * 24, urgency: 'normal', topic: `quest-${message.tag ?? 'dormant'}` },
    },
    subscription,
    { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
  )
  return fetch(target.endpoint, payload)
}
