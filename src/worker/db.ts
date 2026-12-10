import { neon } from '@neondatabase/serverless'

import type { Env } from './push'

// One Postgres client per Worker isolate. The driver speaks HTTP, so nothing
// keeps a connection open between two requests: it suits a Worker exactly, and
// the connection string stays a secret (`wrangler secret put DATABASE_URL`).

// Row mode, no full result object: `sql\`…\`` is an array of rows.
type Client = ReturnType<typeof neon<false, false>>

let cached: Client | null = null
let cachedUrl = ''

/** The Neon client, or a 503 when this deployment has no database yet. */
export function db(env: Env): Client {
  if (!env.DATABASE_URL) throw new HttpError(503, 'Base non configurée sur cet hébergement')
  if (!cached || cachedUrl !== env.DATABASE_URL) {
    cached = neon(env.DATABASE_URL)
    cachedUrl = env.DATABASE_URL
  }
  return cached
}

/** An error with a status and a sentence the app can show as-is. */
export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
