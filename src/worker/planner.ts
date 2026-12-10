import { Hono } from 'hono'

import { bearer, emailKey, fingerprint, hashPassword, looksLikeEmail, newSession, verifyPassword } from './auth'
import { db, HttpError } from './db'
import type { Env } from './push'

// The account and sync API. One account, one planner document, one revision
// number. A device sends the revision it last saw; if the server has moved on,
// the write is refused with the newer copy instead of silently overwriting
// another device's work. The app then asks the player which one to keep.

const planner = new Hono<{ Bindings: Env }>()

/** A planner bigger than this is a bug, not a plan. */
const MAX_STATE_BYTES = 1_500_000

type AccountRow = { id: string; email: string }
type PlannerRow = { revision: string | number; state: unknown; updated_at: string }

async function readBody(c: { req: { json: () => Promise<unknown> } }): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await c.req.json()
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** The account behind the bearer token, or a 401. */
async function accountOf(c: { req: { header: (name: string) => string | undefined }; env: Env }): Promise<AccountRow> {
  const token = bearer(c.req.header('Authorization'))
  if (!token) throw new HttpError(401, 'Connecte-toi d’abord')
  const sql = db(c.env)
  const rows = await sql`
    UPDATE sessions SET last_seen_at = now()
    WHERE token_hash = ${await fingerprint(token)}
    RETURNING account_id`
  const accountId = (rows[0] as { account_id?: string } | undefined)?.account_id
  if (!accountId) throw new HttpError(401, 'Session expirée. Reconnecte-toi')
  const accounts = await sql`SELECT id, email FROM accounts WHERE id = ${accountId}`
  const account = accounts[0] as AccountRow | undefined
  if (!account) throw new HttpError(401, 'Compte introuvable')
  return account
}

/** Turns an HttpError into the JSON the app reads; other errors become a 500. */
function failure(error: unknown) {
  if (error instanceof HttpError) return { status: error.status as 400, body: { error: error.message } }
  console.error('api', error)
  return { status: 500 as const, body: { error: 'Erreur du serveur' } }
}

async function createSession(env: Env, accountId: string): Promise<string> {
  const { token, hash } = await newSession()
  const sql = db(env)
  await sql`INSERT INTO sessions (token_hash, account_id) VALUES (${hash}, ${accountId})`
  return token
}

/** Registers, then signs in at once: one screen, no second step. */
planner.post('/auth/register', async (c) => {
  try {
    const body = await readBody(c)
    if (!body) throw new HttpError(400, 'Formulaire illisible')
    const email = body.email
    const password = body.password
    if (!looksLikeEmail(email)) throw new HttpError(400, 'Cette adresse e-mail ne semble pas valide')
    if (typeof password !== 'string' || password.length < 8) throw new HttpError(400, 'Le mot de passe doit faire au moins 8 caractères')
    if (password.length > 200) throw new HttpError(400, 'Mot de passe trop long')

    const sql = db(c.env)
    const key = emailKey(email)
    const existing = await sql`SELECT id FROM accounts WHERE email_key = ${key}`
    if (existing.length) throw new HttpError(409, 'Un compte existe déjà avec cette adresse')

    const hash = await hashPassword(password)
    const created = await sql`
      INSERT INTO accounts (email, email_key, password_hash)
      VALUES (${email.trim()}, ${key}, ${hash})
      RETURNING id, email`
    const account = created[0] as AccountRow
    const token = await createSession(c.env, account.id)
    return c.json({ token, account }, 201)
  } catch (error) {
    const { status, body } = failure(error)
    return c.json(body, status)
  }
})

planner.post('/auth/login', async (c) => {
  try {
    const body = await readBody(c)
    if (!body) throw new HttpError(400, 'Formulaire illisible')
    const email = body.email
    const password = body.password
    if (!looksLikeEmail(email) || typeof password !== 'string') throw new HttpError(401, 'Adresse ou mot de passe incorrect')

    const sql = db(c.env)
    const rows = await sql`SELECT id, email, password_hash FROM accounts WHERE email_key = ${emailKey(email)}`
    const row = rows[0] as (AccountRow & { password_hash: string }) | undefined
    // The same sentence either way: it tells nothing about which part is wrong.
    if (!row || !(await verifyPassword(password, row.password_hash))) {
      throw new HttpError(401, 'Adresse ou mot de passe incorrect')
    }
    const token = await createSession(c.env, row.id)
    return c.json({ token, account: { id: row.id, email: row.email } })
  } catch (error) {
    const { status, body } = failure(error)
    return c.json(body, status)
  }
})

/** Forgets this device's token only; other devices stay signed in. */
planner.post('/auth/logout', async (c) => {
  try {
    const token = bearer(c.req.header('Authorization'))
    if (token) {
      const sql = db(c.env)
      await sql`DELETE FROM sessions WHERE token_hash = ${await fingerprint(token)}`
    }
    return c.body(null, 204)
  } catch (error) {
    const { status, body } = failure(error)
    return c.json(body, status)
  }
})

/** Who is signed in, and at which revision their planner sits. */
planner.get('/me', async (c) => {
  try {
    const account = await accountOf(c)
    const sql = db(c.env)
    const rows = await sql`SELECT revision FROM planners WHERE account_id = ${account.id}`
    const revision = rows[0] ? Number((rows[0] as { revision: string }).revision) : 0
    return c.json({ account, revision })
  } catch (error) {
    const { status, body } = failure(error)
    return c.json(body, status)
  }
})

/** The whole plan, or `state: null` for an account that never synced. */
planner.get('/planner', async (c) => {
  try {
    const account = await accountOf(c)
    const sql = db(c.env)
    const rows = await sql`SELECT revision, state, updated_at FROM planners WHERE account_id = ${account.id}`
    const row = rows[0] as PlannerRow | undefined
    if (!row) return c.json({ revision: 0, state: null, updatedAt: null })
    return c.json({ revision: Number(row.revision), state: row.state, updatedAt: row.updated_at })
  } catch (error) {
    const { status, body } = failure(error)
    return c.json(body, status)
  }
})

/**
 * Writes the plan. The body carries the revision the app last read:
 *   same revision → written, revision goes up by one;
 *   other revision → 409 with the server copy, and the app asks the player.
 */
planner.put('/planner', async (c) => {
  try {
    const account = await accountOf(c)
    const body = await readBody(c)
    if (!body || typeof body.state !== 'object' || body.state === null) throw new HttpError(400, 'Planning manquant')
    const revision = Number(body.revision)
    if (!Number.isInteger(revision) || revision < 0) throw new HttpError(400, 'Révision invalide')
    const size = JSON.stringify(body.state).length
    if (size > MAX_STATE_BYTES) throw new HttpError(413, 'Planning trop gros pour la base')

    const sql = db(c.env)
    const current = (await sql`SELECT revision, state, updated_at FROM planners WHERE account_id = ${account.id}`)[0] as
      | PlannerRow
      | undefined

    if (!current) {
      if (revision !== 0) {
        return c.json({ error: 'Ce compte n’a pas encore de planning' }, 409)
      }
      const created = await sql`
        INSERT INTO planners (account_id, revision, state)
        VALUES (${account.id}, 1, ${JSON.stringify(body.state)}::jsonb)
        RETURNING revision, updated_at`
      const row = created[0] as PlannerRow
      return c.json({ revision: Number(row.revision), updatedAt: row.updated_at })
    }

    if (Number(current.revision) !== revision) {
      return c.json(
        {
          error: 'Un autre appareil a écrit après cette lecture',
          planner: { revision: Number(current.revision), state: current.state, updatedAt: current.updated_at },
        },
        409,
      )
    }

    const updated = await sql`
      UPDATE planners
      SET state = ${JSON.stringify(body.state)}::jsonb,
          revision = revision + 1,
          updated_at = now()
      WHERE account_id = ${account.id}
      RETURNING revision, updated_at`
    const row = updated[0] as PlannerRow
    return c.json({ revision: Number(row.revision), updatedAt: row.updated_at })
  } catch (error) {
    const { status, body } = failure(error)
    return c.json(body, status)
  }
})

export { planner }
