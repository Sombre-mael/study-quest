import { Hono } from 'hono'
import { cors } from 'hono/cors'

import { planner } from './planner'
import { sendPush, type Env, type PushMessage, type PushTarget } from './push'

// The Worker in front of the app, plus the one thing a browser cannot do alone:
// speak while the app is closed. What comes from here, in the order a day is
// lived — the sleeping quest on its queued date, the exam three days out, the
// daily nudge at the hour the player picked, the evening catch-up, the Sunday
// review, and the win-back after a few silent days.
//
// Plans and quests stay in the device; only a push subscription, the sentences
// to show, the days to show them and a last-seen date are stored, without any
// identity.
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

/** One device, as the cron reads it. */
type DeviceRow = {
  endpoint: string
  p256dh: string
  auth: string
  remind_on: string | null
  title: string | null
  body: string | null
  url: string | null
  daily_hour: number | null
  tz_offset: number
  daily_body: string | null
  daily_body_on: string | null
  daily_sent_on: string | null
  studied_on: string | null
  last_seen_on: string | null
  opened_from_push_on: string | null
  catch_up_hour: number | null
  catch_up_sent_on: string | null
  weekly_sent_on: string | null
  exams: string | null
  exam_sent: string | null
  winback_sent_on: string | null
  winback_step: number
}

/** An exam the app asked us to announce, three days out then the day before. */
type Exam = { title: string; date: string }

const isDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

const text = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null

/** A local hour of the day, 0..23. Anything else turns that reminder off. */
const isHour = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 23

/** Minutes to add to UTC to get the device's local time, bounded to real zones. */
const readOffset = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(-840, Math.min(840, Math.round(value))) : 0

/** At most three exams, each with a readable title and a real date. */
function readExams(value: unknown): string | null {
  if (!Array.isArray(value)) return null
  const clean: Exam[] = []
  for (const entry of value.slice(0, 3)) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as Record<string, unknown>
    const title = text(record.title, 60)
    if (!title || !isDate(record.date)) continue
    clean.push({ title, date: record.date })
  }
  return clean.length ? JSON.stringify(clean) : null
}

function parseExams(raw: string | null): Exam[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as Exam[]
    return Array.isArray(parsed) ? parsed.filter((e) => e && typeof e.title === 'string' && isDate(e.date)) : []
  } catch {
    return []
  }
}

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

// One call stores the device, the sentences to say and when to say them. Only
// the keys the app actually sent change, so cutting one reminder leaves the
// others exactly where they were. The app repeats the call on every open, so a
// moved date, a new hour or a new day's plan simply replaces the old one.
app.post('/api/push/subscribe', async (c) => {
  const parsed = await body(c)
  const target = readTarget(parsed)
  if (!target || !parsed) return c.json({ error: 'Abonnement invalide' }, 400)

  const kept = await c.env.DB.prepare(
    `SELECT remind_on, title, body, url, daily_hour, tz_offset, daily_body, daily_body_on, studied_on,
            last_seen_on, catch_up_hour, exams, winback_step
     FROM push_reminder WHERE endpoint = ?`,
  )
    .bind(target.endpoint)
    .first<DeviceRow>()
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
  const lastSeenOn = sent('seenOn') ? (isDate(parsed.seenOn) ? parsed.seenOn : null) : (kept?.last_seen_on ?? null)
  const openedFromPushOn = sent('openedFromPushOn')
    ? (isDate(parsed.openedFromPushOn) ? parsed.openedFromPushOn : null)
    : (kept?.opened_from_push_on ?? null)
  const catchUpHour = sent('catchUpHour') ? (isHour(parsed.catchUpHour) ? parsed.catchUpHour : null) : (kept?.catch_up_hour ?? null)
  const exams = sent('exams') ? readExams(parsed.exams) : (kept?.exams ?? null)

  // Coming back ends the win-back sequence: the next absence starts at J+3.
  const returned = lastSeenOn !== null && kept?.last_seen_on !== undefined && kept.last_seen_on !== lastSeenOn
  const winbackStep = returned ? 0 : (kept?.winback_step ?? 0)
  const winbackSentOn = returned ? null : (kept?.winback_sent_on ?? null)

  await c.env.DB.prepare(
    `INSERT INTO push_reminder (endpoint, p256dh, auth, remind_on, title, body, url, daily_hour, tz_offset, daily_body, daily_body_on, studied_on,
                                last_seen_on, opened_from_push_on, catch_up_hour, exams, winback_sent_on, winback_step, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
       last_seen_on = excluded.last_seen_on,
       opened_from_push_on = excluded.opened_from_push_on,
       catch_up_hour = excluded.catch_up_hour,
       exams = excluded.exams,
       winback_sent_on = excluded.winback_sent_on,
       winback_step = excluded.winback_step,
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
      lastSeenOn,
      openedFromPushOn,
      catchUpHour,
      exams,
      winbackSentOn,
      winbackStep,
      new Date().toISOString(),
    )
    .run()

  return c.json({ ok: true, scheduled: remindOn, dailyHour, catchUpHour })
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
  const row = await c.env.DB.prepare('SELECT endpoint, p256dh, auth FROM push_reminder WHERE endpoint = ?')
    .bind(target.endpoint)
    .first<PushTarget>()
  if (!row) return c.json({ error: 'Appareil inconnu' }, 404)
  try {
    const res = await sendPush(c.env, row, {
      title: 'Study Quest',
      body: 'Les rappels arrivent bien, même app fermée. C’est réglé.',
      url: './',
      vibrate: [80, 60, 80],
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

// Accounts and the synced planner (Neon Postgres). Registered before the
// catch-alls, so their own 404/405 still win.
app.route('/api', planner)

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

const DAY = 86_400_000

/** Whole days from one YYYY-MM-DD to another; negative when `to` is earlier. */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY)

/** Columns the cron may write back after a message went out. */
const PATCHABLE = new Set([
  'remind_on',
  'daily_sent_on',
  'catch_up_sent_on',
  'weekly_sent_on',
  'exam_sent',
  'winback_sent_on',
  'winback_step',
])

async function patchRow(env: Env, endpoint: string, patch: Array<[string, string | number | null]>) {
  const fields = patch.filter(([key]) => PATCHABLE.has(key))
  if (!fields.length) return
  const set = fields.map(([key]) => `${key} = ?`).join(', ')
  await env.DB.prepare(`UPDATE push_reminder SET ${set}, fail_count = 0 WHERE endpoint = ?`)
    .bind(...fields.map(([, value]) => value), endpoint)
    .run()
}

/** The link the notification opens, tagged so the app can count the return. */
function fromPush(url: string | null): string {
  const path = url && url.startsWith('/') ? url : '/'
  return `${path}${path.includes('?') ? '&' : '?'}from=push`
}

/**
 * One pass over every reminder, device by device, in the order a day is lived.
 * At most two messages leave per device per run, and none between 22 h and 8 h.
 */
async function runDueReminders(env: Env, now: Date) {
  const counts = { sent: 0, dropped: 0, failed: 0, devices: 0 }

  const rows = await env.DB.prepare(
    `SELECT endpoint, p256dh, auth, remind_on, title, body, url, daily_hour, tz_offset, daily_body, daily_body_on,
            daily_sent_on, studied_on, last_seen_on, opened_from_push_on, catch_up_hour, catch_up_sent_on,
            weekly_sent_on, exams, exam_sent, winback_sent_on, winback_step
     FROM push_reminder LIMIT 200`,
  ).all<DeviceRow>()

  for (const row of rows.results) {
    counts.devices++
    const target: PushTarget = { endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth }
    const local = new Date(now.getTime() + row.tz_offset * 60_000)
    const date = local.toISOString().slice(0, 10)
    const hour = local.getUTCHours()
    const weekday = local.getUTCDay()
    // Nothing after 21 h 30 and nothing before 8 h: a reminder is not an alarm.
    const quiet = hour >= 22 || hour < 8
    let spoken = 0

    const send = async (message: PushMessage, patch: Array<[string, string | number | null]> = []) => {
      if (spoken >= 2) return false
      const outcome = await deliver(env, target, message)
      if (outcome === 'sent') {
        counts.sent++
        spoken++
        await env.DB.prepare('UPDATE push_reminder SET sent_count = sent_count + 1, last_notif_at = ? WHERE endpoint = ?')
          .bind(now.toISOString(), row.endpoint)
          .run()
        await patchRow(env, row.endpoint, patch)
        return true
      }
      if (outcome === 'dropped') counts.dropped++
      else counts.failed++
      return false
    }

    // 1. A sleeping quest, on the date the app queued. The date is cleared
    // whatever happens next, so it is said once.
    if (row.remind_on && !quiet && row.remind_on <= date) {
      await send(
        {
          title: row.title ?? 'Ta quête dort',
          body: row.body ?? 'Un objectif attend un signe de vie.',
          url: fromPush(row.url),
          tag: 'quete-endormie',
          vibrate: [200],
        },
        [['remind_on', null]],
      )
    }

    // 2. An exam that is close: J-3, then the evening before.
    if (!quiet) {
      for (const exam of parseExams(row.exams)) {
        const left = daysBetween(date, exam.date)
        if (left !== 3 && left !== 1) continue
        const key = `${exam.date}|${left}`
        if (row.exam_sent === key) continue
        const body =
          left === 3
            ? `« ${exam.title} » est dans 3 jours. Deux cartes ce soir suffisent.`
            : `« ${exam.title} » est demain. Une relecture tranquille, rien de plus.`
        const went = await send(
          { title: left === 3 ? 'Trois jours avant l’épreuve' : 'Demain, l’épreuve', body, url: fromPush('/planning'), tag: 'epreuve', vibrate: [60, 40, 60, 40, 60] },
          [['exam_sent', key]],
        )
        if (went) break
      }
    }

    // 3. The daily nudge: today's own session if the app sent one, otherwise the
    // streak sentence it wrote, otherwise something neutral. Never on a day
    // already studied.
    // The sentence the app wrote, when it is from today or yesterday: it names
    // the session or the ritual of the day.
    const yesterday = new Date(local.getTime() - DAY).toISOString().slice(0, 10)
    const fresh = row.daily_body_on === date || row.daily_body_on === yesterday ? row.daily_body : null

    if (row.daily_hour !== null && hour >= row.daily_hour && row.daily_sent_on !== date && row.studied_on !== date) {
      await send(
        {
          title: 'Ta prochaine séance t’attend',
          body: fresh ?? 'Un premier pas aujourd’hui : quelques minutes suffisent.',
          url: fromPush(row.url),
          tag: 'serie-quotidienne',
          vibrate: [120],
        },
        [['daily_sent_on', date]],
      )
    }

    // 4. The evening catch-up, only when the day is still empty.
    if (
      row.catch_up_hour !== null &&
      hour >= row.catch_up_hour &&
      row.catch_up_sent_on !== date &&
      row.studied_on !== date &&
      !quiet
    ) {
      await send(
        {
          title: 'Il reste un peu de temps ce soir',
          body: fresh ?? 'Dix minutes, et la journée compte. Le plan est encore là.',
          url: fromPush('/planning'),
          tag: 'rattrapage',
          vibrate: [120],
        },
        [['catch_up_sent_on', date]],
      )
    }

    // 5. The Sunday rendezvous: the week's review, only to someone who has not
    // opened the app today.
    if (weekday === 0 && hour >= 18 && row.weekly_sent_on !== date && row.last_seen_on !== date && !quiet) {
      await send(
        {
          title: 'Le rendez-vous de la semaine',
          body: 'Trois minutes : ce qui a avancé, ce qui bloque, et le pas suivant.',
          url: fromPush('/revue'),
          tag: 'revue-hebdo',
          vibrate: [200],
        },
        [['weekly_sent_on', date]],
      )
    }

    // 6. The win-back: three silent days, then seven, then silence. Opening the
    // app resets the step, so the next absence starts again at J+3.
    if (row.last_seen_on && !quiet && hour >= 9) {
      const silent = daysBetween(row.last_seen_on, date)
      if (silent >= 3 && row.winback_step < 2) {
        const step = row.winback_step === 0 && silent >= 3 ? 1 : silent >= 7 ? 2 : 0
        if (step !== 0) {
          await send(
            {
              title: step === 1 ? 'Ton plan t’attend' : 'On reprend là où tu t’es arrêté',
              body:
                step === 1
                  ? 'Un objectif, une séance de dix minutes. C’est tout ce qu’il faut pour repartir.'
                  : 'Rien n’est perdu. Une carte, une marche : la série repart d’un seul pas.',
              url: fromPush('/'),
              tag: 'relance',
              vibrate: [300],
            },
            [
              ['winback_sent_on', date],
              ['winback_step', step],
            ],
          )
        }
      }
    }
  }

  return counts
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
