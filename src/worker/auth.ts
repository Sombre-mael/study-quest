// Passwords and sessions, with the Web Crypto the Worker already has: no
// dependency, nothing to keep in sync. A password is never stored, and a
// session token is stored only as a SHA-256 fingerprint, so a copy of the
// database cannot be replayed as a login.

// Cloudflare refuses PBKDF2 above 100 000 rounds, and plain workerd does not:
// this is the strongest count the deployed Worker accepts.
const ITERATIONS = 100_000
const SALT_BYTES = 16
const KEY_BYTES = 32
const TOKEN_BYTES = 32

const encoder = new TextEncoder()

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function pbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' }, key, KEY_BYTES * 8)
  return new Uint8Array(bits)
}

/** `pbkdf2$itérations$sel$empreinte`, each part in base64. */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await pbkdf2(password, salt, ITERATIONS)
  return `pbkdf2$${ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, expected] = stored.split('$')
  if (scheme !== 'pbkdf2' || !iterations || !salt || !expected) return false
  const rounds = Number(iterations)
  if (!Number.isInteger(rounds) || rounds < 1000) return false
  const hash = await pbkdf2(password, fromBase64(salt), rounds)
  const wanted = fromBase64(expected)
  // Compare in constant time: same length, same bytes.
  if (hash.length !== wanted.length) return false
  let diff = 0
  for (let i = 0; i < hash.length; i++) diff |= hash[i]! ^ wanted[i]!
  return diff === 0
}

/** A new session token, and the fingerprint to store in its place. */
export async function newSession(): Promise<{ token: string; hash: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES))
  const token = toBase64Url(bytes)
  return { token, hash: await fingerprint(token) }
}

export async function fingerprint(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(token))
  return toBase64(new Uint8Array(digest))
}

/** The token the app sends: `Authorization: Bearer …`. */
export function bearer(header: string | undefined): string | null {
  if (!header) return null
  const match = /^Bearer\s+([A-Za-z0-9\-_.]+)$/i.exec(header.trim())
  return match?.[1] ?? null
}

/** The address as stored: trimmed and folded, so ALICE@x and alice@x are one account. */
export function emailKey(email: string): string {
  return email.trim().toLowerCase()
}

export function looksLikeEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}
