import { Hono } from 'hono'
import { cors } from 'hono/cors'

import { sendPush, type Env, type PushMessage, type PushTarget } from './push'

// The Worker in front of the app, plus the one thing a browser cannot do alone:
// speak while the app is closed. Two kinds of reminders come from here — the
// sleeping quest, on a date the app queued, and the daily nudge at the hour the
// player picked, which is what keeps a streak alive.
//
// Plans and quests stay in the device; only a push subscription, the sentence
// to show and the moment to show it are stored, without any identity.
//
// Unknown /api paths are a JSON 404; everything else falls through to the built
// assets, which answer any app path (/, /week, /stats, /focus/:id …) with
// index.html.

const app = new Hono<{ Bindings: Env }>()

// The app is also published as a static site (Vercel, GitHub Pages). From there
// the browser calls this Worker on another origin to subscribe and to read the
// public key, so those origins have to be allowed. Localhost is allowed for the
// local preview; workers.dev is this Worker's own origin.
const STATIC_HOSTS = new Set(['https://study-quest-bay.vercel.app', 'https://sombre-mael.github.io'])
const isLocalOrigin = (origin: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)

app.use('/api/*',
  cors({
    origin: (origin) =>
      !origin || STATIC_HOSTS.has(origin) || origin.endsWith('.workers.dev') || isLocalOrigin(origin) ? origin : null,
    allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  }),
)

type Row = {
  endpoint: string
  p256dh: string
  auth: string
  title: string | null
  body: string | null
  url: string | null
}

type DailyRow = {
  endpoint: string
  p256dh: string
  auth: string
  url: string | null
  daily_hour: number
  tz_offset: number
  daily_body: string | null
  daily_body_on: string | null
  daily_sent_on: string | null
  studied_on: string | null
}

/** The reminder fields a device already has, kept when a call does not replace them. */
type KeptRow = {
  remind_on: string | null
  title: string | null
  body: string | null
  url: string | null
  daily_hour: number | null
  tz_offset: number
  daily_body: string | null
  daily_body_on: string | null
  studied_on: string | null
}

const isDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

const text = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null

/** A local hour of the day, 0..23. Anything else turns the daily nudge off. */
const isHour = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 23

/** Minutes to add to UTC to get the device's local time, bounded to real zones. */
const readOffset = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(-840, Math.min(840, Math.round(value))) : 0

async function body(c: { req: { json: () => Promise<unknown> } }): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await c.req.json()
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** The subscription as PushManager.subscribe() produces it, or null. */
function readTarget(value: Record<string, unknown> | null): PushTarget | null {
  if (!value) return null
  const endpoint = typeof value.endpoint === 'string' ? value.endpoint : ''
  const keys = value.keys && typeof value.keys === 'object' ? (value.keys as Record<string, unknown>) : null
  const p256dh = typeof keys?.p256dh === 'string' ? keys.p256dh : ''
  const auth = typeof keys?.auth === 'string' ? keys.auth : ''
  // Push services are https only; anything else cannot be signed for.
  if (!endpoint.startsWith('https://') || !p256dh || !auth) return null
  return { endpoint, p256dh, auth }
}

app.get('/api/health', (c) => c.json({ ok: true }))

/** The public half devices subscribe with. Not a secret. */
app.get('/api/push/key', (c) =>
  c.env.VAPID_PUBLIC_KEY ? c.json({ key: c.env.VAPID_PUBLIC_KEY }) : c.json({ error: 'Rappels non configurés' }, 503),
)

// One call stores the device, the next sleeping-quest date and the daily hour.
// Only the keys the app actually sent change, so cutting one reminder leaves
// the other queue exactly where it was. The app repeats the call on every open,
// so a moved date or a new hour simply replaces the old one.
app.post('/api/push/subscribe', async (c) => {
  const parsed = await body(c)
  const target = readTarget(parsed)
  if (!target || !parsed) return c.json({ error: 'Abonnement invalide' }, 400)

  const kept = await c.env.DB.prepare(
    `SELECT remind_on, title, body, url, daily_hour, tz_offset, daily_body, daily_body_on, studied_on
     FROM push_reminder WHERE endpoint = ?`,
  )
    .bind(target.endpoint)
    .first<KeptRow>()
  const sent = (key: string) => Object.prototype.hasOwnProperty.call(parsed, key)

  // A null date clears the sleeping-quest queue: nothing to remind about yet.
  const remindOn = sent('remindOn') ? (isDate(parsed.remindOn) ? parsed.remindOn : null) : (kept?.remind_on ?? null)
  const title = sent('title') ? text(parsed.title, 80) : (kept?.title ?? null)
  const bodyText = sent('body') ? text(parsed.body, 160) : (kept?.body ?? null)
  const url = sent('url')
    ? typeof parsed.url === 'string' && parsed.url.startsWith('/')
      ? parsed.url.slice(0, 200)
      : '/'
    : (kept?.url ?? '/')
  const dailyHour = sent('dailyHour') ? (isHour(parsed.dailyHour) ? parsed.dailyHour : null) : (kept?.daily_hour ?? null)
  const offset = sent('tzOffset') ? readOffset(parsed.tzOffset) : (kept?.tz_offset ?? 0)
  const dailyBody = sent('dailyBody') ? text(parsed.dailyBody, 160) : (kept?.daily_body ?? null)
  const dailyBodyOn = sent('dailyBodyOn') ? (isDate(parsed.dailyBodyOn) ? parsed.dailyBodyOn : null) : (kept?.daily_body_on ?? null)
  const studiedOn = sent('studiedOn') ? (isDate(parsed.studiedOn) ? parsed.studiedOn : null) : (kept?.studied_on ?? null)

  await c.env.DB.prepare(
    `INSERT INTO push_reminder (endpoint, p256dh, auth, remind_on, title, body, url, daily_hour, tz_offset, daily_body, daily_body_on, studied_on, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       remind_on = excluded.remind_on,
       title = excluded.title,
       body = excluded.body,
       url = excluded.url,
       daily_hour = excluded.daily_hour,
       tz_offset = excluded.tz_offset,
       daily_body = excluded.daily_body,
       daily_body_on = excluded.daily_body_on,
       studied_on = excluded.studied_on,
       fail_count = 0`,
  )
    .bind(
      target.endpoint,
      target.p256dh,
      target.auth,
      remindOn,
      title,
      bodyText,
      url,
      dailyHour,
      offset,
      dailyBody,
      dailyBodyOn,
      studiedOn,
      new Date().toISOString(),
    )
    .run()

  return c.json({ ok: true, scheduled: remindOn, dailyHour })
})

app.delete('/api/push/subscribe', async (c) => {
  const target = readTarget(await body(c))
  const endpoint = target?.endpoint ?? c.req.query('endpoint')
  if (!endpoint) return c.json({ error: 'Abonnement invalide' }, 400)
  await c.env.DB.prepare('DELETE FROM push_reminder WHERE endpoint = ?').bind(endpoint).run()
  return c.json({ ok: true })
})

/** Sends one reminder now, so the settings switch can prove it works. */
app.post('/api/push/test', async (c) => {
  const target = readTarget(await body(c))
  if (!target) return c.json({ error: 'Abonnement invalide' }, 400)
  const row = await c.env.DB.prepare('SELECT endpoint, p256dh, auth, title, body, url FROM push_reminder WHERE endpoint = ?')
    .bind(target.endpoint)
    .first<Row>()
  if (!row) return c.json({ error: 'Appareil inconnu' }, 404)
  try {
    const res = await sendPush(c.env, row, {
      title: 'Study Quest',
      body: 'Les rappels arrivent bien, même app fermée. C’est réglé.',
      url: './',
    })
    if (res.status === 404 || res.status === 410) {
      await c.env.DB.prepare('DELETE FROM push_reminder WHERE endpoint = ?').bind(row.endpoint).run()
      return c.json({ error: 'Abonnement expiré' }, 410)
    }
    if (!res.ok) return c.json({ error: 'Le service de push a refusé', status: res.status }, 502)
    return c.json({ ok: true })
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Envoi impossible' }, 502)
  }
})

app.all('/api/push/*', (c) => c.json({ error: 'Introuvable' }, 404))
app.all('/api/health', (c) => c.json({ error: 'Méthode non autorisée' }, 405, { Allow: 'GET' }))
app.all('/api/*', (c) => c.json({ error: 'Introuvable' }, 404))

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

/** Counts one failed delivery; drops the row after three, so it cannot nag for ever. */
async function recordFailure(env: Env, endpoint: string): Promise<'dropped' | 'failed'> {
  const current = await env.DB.prepare('SELECT fail_count FROM push_reminder WHERE endpoint = ?')
    .bind(endpoint)
    .first<{ fail_count: number }>()
  const failures = (current?.fail_count ?? 0) + 1
  if (failures >= 3) {
    await env.DB.prepare('DELETE FROM push_reminder WHERE endpoint = ?').bind(endpoint).run()
    return 'dropped'
  }
  await env.DB.prepare('UPDATE push_reminder SET fail_count = ? WHERE endpoint = ?').bind(failures, endpoint).run()
  return 'failed'
}

/** Signs and sends one message, forgetting a device that stopped answering. */
async function deliver(env: Env, target: PushTarget, message: PushMessage): Promise<'sent' | 'dropped' | 'failed'> {
  try {
    const res = await sendPush(env, target, message)
    if (res.status === 404 || res.status === 410) {
      // The device unsubscribed or the endpoint expired: stop keeping it.
      await env.DB.prepare('DELETE FROM push_reminder WHERE endpoint = ?').bind(target.endpoint).run()
      return 'dropped'
    }
    if (!res.ok) return recordFailure(env, target.endpoint)
    return 'sent'
  } catch (error) {
    console.error('rappel échoué', target.endpoint, error instanceof Error ? error.message : error)
    return recordFailure(env, target.endpoint)
  }
}

/** One pass over both kinds of reminder: the dated one, and today's daily nudge. */
async function runDueReminders(env: Env, now: Date) {
  let sent = 0
  let dropped = 0
  let failed = 0

  const dated = await env.DB.prepare(
    'SELECT endpoint, p256dh, auth, title, body, url FROM push_reminder WHERE remind_on IS NOT NULL AND remind_on <= ? LIMIT 200',
  )
    .bind(now.toISOString().slice(0, 10))
    .all<Row>()

  for (const row of dated.results) {
    const outcome = await deliver(env, row, {
      title: row.title ?? 'Ta quête dort',
      body: row.body ?? 'Un objectif attend un signe de vie.',
      url: row.url ?? '/',
    })
    if (outcome === 'sent') {
      await env.DB.prepare('UPDATE push_reminder SET remind_on = NULL, sent_at = ?, fail_count = 0 WHERE endpoint = ?')
        .bind(now.toISOString(), row.endpoint)
        .run()
      sent++
    } else if (outcome === 'dropped') dropped++
    else failed++
  }

  // The daily nudge: the cron runs every hour, each device is spoken to once
  // the local clock has passed its hour, and never twice on the same local day.
  const daily = await env.DB.prepare(
    `SELECT endpoint, p256dh, auth, url, daily_hour, tz_offset, daily_body, daily_body_on, daily_sent_on, studied_on
     FROM push_reminder WHERE daily_hour IS NOT NULL LIMIT 200`,
  ).all<DailyRow>()

  for (const row of daily.results) {
    const local = new Date(now.getTime() + row.tz_offset * 60_000)
    const localDate = local.toISOString().slice(0, 10)
    if (local.getUTCHours() < row.daily_hour) continue
    if (row.daily_sent_on === localDate || row.studied_on === localDate) continue

    // The streak sentence is only true the day it was written (or the day
    // after, when it counted the run up to yesterday). Older than that, it
    // would invent a series that has since died: say something neutral.
    const yesterday = new Date(local.getTime() - 86_400_000).toISOString().slice(0, 10)
    const fresh = row.daily_body_on === localDate || row.daily_body_on === yesterday
    const outcome = await deliver(env, row, {
      title: 'Ta prochaine séance t’attend',
      body: (fresh ? row.daily_body : null) ?? 'Quelques minutes aujourd’hui et la série repart.',
      url: row.url ?? '/',
      tag: 'serie-quotidienne',
    })
    if (outcome === 'sent') {
      await env.DB.prepare('UPDATE push_reminder SET daily_sent_on = ?, sent_at = ?, fail_count = 0 WHERE endpoint = ?')
        .bind(localDate, now.toISOString(), row.endpoint)
        .run()
      sent++
    } else if (outcome === 'dropped') dropped++
    else failed++
  }

  return { sent, dropped, failed }
}

export default {
  fetch: app.fetch,
  // Runs hourly (see triggers.crons in wrangler.jsonc) and only sends what the
  // app queued; a closed app is exactly the case this exists for.
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const now = new Date()
    ctx.waitUntil(runDueReminders(env, now).then((counts) => console.log('rappels', JSON.stringify(counts))))
  },
} satisfies ExportedHandler<Env>
