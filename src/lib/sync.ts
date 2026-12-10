// Accounts and the shared planner. The whole plan is one document: this device
// reads the account's revision, writes its plan against that revision, and the
// server refuses a write based on an older copy instead of overwriting another
// device's work. On a refusal the app keeps both copies and asks the player
// which one to keep.
//
// Everything here is optional: with no account, the plan lives in this browser
// alone, exactly as before.

import { useCallback, useEffect, useRef, useState } from 'react'

import type { Action, State } from './store'

const TOKEN_KEY = 'study-planner:token'
const META_KEY = 'study-planner:sync'

const DEPLOYED_WORKER = 'https://study-planner.sombremael.workers.dev'

export type Account = { id: string; email: string }
export type Remote = { revision: number; state: State | null }
export type SyncStatus = 'signed-out' | 'connecting' | 'saving' | 'synced' | 'conflict' | 'error'
export type SyncMode = 'login' | 'register'

type Meta = { revision: number; email: string; at: string }
type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string }

// Served by the Worker, the calls stay same-origin. Served by a static host
// (Vercel, GitHub Pages, the local preview), they go to the deployed Worker,
// like the reminder calls in push.ts.
function apiBase(): string {
  if (typeof window === 'undefined') return ''
  const { hostname } = window.location
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
  if (local || hostname.endsWith('.workers.dev')) return ''
  return import.meta.env.VITE_PUSH_API ?? DEPLOYED_WORKER
}

function api(path: string): string {
  const origin = apiBase()
  return origin ? `${origin}/api${path}` : `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/api${path}`
}

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function writeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Private mode: the account still works for this visit.
  }
}

function readMeta(): Meta | null {
  try {
    const raw = localStorage.getItem(META_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Meta>
    if (typeof parsed.revision !== 'number' || typeof parsed.email !== 'string') return null
    return { revision: parsed.revision, email: parsed.email, at: typeof parsed.at === 'string' ? parsed.at : '' }
  } catch {
    return null
  }
}

function writeMeta(meta: Meta | null) {
  try {
    if (meta) localStorage.setItem(META_KEY, JSON.stringify(meta))
    else localStorage.removeItem(META_KEY)
  } catch {
    // Nothing to keep; the next save writes the revision again.
  }
}

async function call<T>(
  path: string,
  token: string | null,
  init?: { method?: string; body?: unknown },
): Promise<Result<T>> {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (init?.body !== undefined) headers['Content-Type'] = 'application/json'
  try {
    const res = await fetch(api(path), {
      method: init?.method ?? 'GET',
      headers,
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    })
    if (res.status === 204) return { ok: true, data: undefined as T }
    const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null
    if (!res.ok) return { ok: false, status: res.status, error: data?.error ?? 'Le serveur n’a pas répondu comme prévu.' }
    return { ok: true, data: data as T }
  } catch {
    return { ok: false, status: 0, error: 'Impossible de joindre le serveur. Vérifie ta connexion.' }
  }
}

/** Creates the account or signs in, and returns the session token at once. */
async function openSession(mode: SyncMode, email: string, password: string): Promise<Result<{ token: string; account: Account }>> {
  return call<{ token: string; account: Account }>(`/auth/${mode}`, null, { method: 'POST', body: { email, password } })
}

export type PlannerSync = {
  status: SyncStatus
  account: Account | null
  revision: number
  lastSync: string | null
  error: string
  /** The server's copy, kept aside after a refused write. */
  conflict: Remote | null
  signIn: (mode: SyncMode, email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  saveNow: () => Promise<void>
  /** Keep this device's plan and overwrite the account's copy. */
  keepLocal: () => Promise<void>
  /** Keep the account's copy and replace this device's plan. */
  takeRemote: () => void
}

/**
 * Pulls the account's plan on arrival, then sends every change a moment after
 * the player stops touching the plan. One account, one plan, one revision.
 */
export function usePlannerSync({ state, dispatch }: { state: State; dispatch: (action: Action) => void }): PlannerSync {
  const [token, setToken] = useState<string | null>(() => readToken())
  const [account, setAccount] = useState<Account | null>(null)
  const [revision, setRevision] = useState(() => readMeta()?.revision ?? 0)
  const [lastSync, setLastSync] = useState<string | null>(null)
  const [status, setStatus] = useState<SyncStatus>(() => (readToken() ? 'connecting' : 'signed-out'))
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState<Remote | null>(null)

  const tokenRef = useRef(token)
  tokenRef.current = token
  const accountRef = useRef(account)
  accountRef.current = account
  const stateRef = useRef(state)
  stateRef.current = state
  const revisionRef = useRef(revision)
  revisionRef.current = revision
  // The plan as the server last saw it: no write when nothing changed.
  const knownRef = useRef('')
  const savingRef = useRef(false)

  const remember = useCallback((next: number, email: string, plan: State) => {
    revisionRef.current = next
    setRevision(next)
    knownRef.current = JSON.stringify(plan)
    const at = new Date().toISOString()
    setLastSync(at)
    writeMeta({ revision: next, email, at })
  }, [])

  /** Signs out locally, with a sentence the screen can show. */
  const forget = useCallback((why: string) => {
    writeToken(null)
    writeMeta(null)
    setToken(null)
    setAccount(null)
    setStatus('signed-out')
    setError(why)
    setConflict(null)
    knownRef.current = ''
  }, [])

  const send = useCallback(async (): Promise<void> => {
    const current = tokenRef.current
    if (!current || savingRef.current) return
    const plan = stateRef.current
    savingRef.current = true
    setStatus('saving')
    try {
      const res = await call<{ revision: number }>(`/planner`, current, {
        method: 'PUT',
        body: { revision: revisionRef.current, state: plan },
      })
      if (res.ok) {
        remember(res.data.revision, accountRef.current?.email ?? readMeta()?.email ?? '', plan)
        setStatus('synced')
        setError('')
        return
      }
      if (res.status === 401) {
        forget('Session expirée. Reconnecte-toi pour retrouver ta synchronisation.')
        return
      }
      if (res.status === 409) {
        // The refusal carries the server's copy; reading it again would race.
        const fresh = await call<Remote>(`/planner`, current)
        if (fresh.ok) {
          setConflict(fresh.data)
          setStatus('conflict')
          return
        }
        setStatus('error')
        setError(fresh.error)
        return
      }
      setStatus('error')
      setError(res.error)
    } finally {
      savingRef.current = false
    }
  }, [forget, remember])

  /** Reads the account's plan and decides what this device should show. */
  const connect = useCallback(
    async (current: string): Promise<void> => {
      setStatus('connecting')
      const who = await call<{ account: Account; revision: number }>(`/me`, current)
      if (!who.ok) {
        if (who.status === 401) forget('Session expirée. Reconnecte-toi.')
        else {
          setStatus('error')
          setError(who.error)
        }
        return
      }
      setAccount(who.data.account)
      const remote = await call<Remote>(`/planner`, current)
      if (!remote.ok) {
        setStatus('error')
        setError(remote.error)
        return
      }
      revisionRef.current = remote.data.revision
      setRevision(remote.data.revision)
      if (!remote.data.state) {
        setStatus('synced')
        await send()
        return
      }
      const local = stateRef.current
      const empty = local.items.length === 0 && local.log.length === 0
      if (empty || JSON.stringify(local) === JSON.stringify(remote.data.state)) {
        dispatch({ type: 'replace', state: remote.data.state })
        remember(remote.data.revision, who.data.account.email, remote.data.state)
        setStatus('synced')
        setError('')
        return
      }
      setConflict(remote.data)
      setStatus('conflict')
    },
    [dispatch, forget, remember, send],
  )

  // A stored token means this device was connected: pick the plan up again.
  useEffect(() => {
    const stored = readToken()
    if (stored) void connect(stored)
    // Runs once: later connections happen from signIn().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Every change, sent shortly after the player stops touching the plan.
  useEffect(() => {
    if (!token || conflict || status === 'signed-out' || status === 'connecting') return
    if (JSON.stringify(state) === knownRef.current) return
    const timer = window.setTimeout(() => void send(), 1200)
    return () => window.clearTimeout(timer)
  }, [state, token, conflict, status, send])

  const signIn = useCallback(
    async (mode: SyncMode, email: string, password: string): Promise<string | null> => {
      setStatus('connecting')
      setError('')
      const res = await openSession(mode, email, password)
      if (!res.ok) {
        setStatus('signed-out')
        return res.error
      }
      writeToken(res.data.token)
      setToken(res.data.token)
      setAccount(res.data.account)
      // A second device meets the account's plan at once.
      await connect(res.data.token)
      return null
    },
    [connect],
  )

  const signOut = useCallback(async (): Promise<void> => {
    const current = tokenRef.current
    writeToken(null)
    writeMeta(null)
    setToken(null)
    setAccount(null)
    setConflict(null)
    setStatus('signed-out')
    setError('')
    knownRef.current = ''
    if (current) await call<undefined>(`/auth/logout`, current, { method: 'POST' })
  }, [])

  const saveNow = useCallback(async (): Promise<void> => {
    if (!tokenRef.current) return
    knownRef.current = ''
    await send()
  }, [send])

  const keepLocal = useCallback(async (): Promise<void> => {
    const remote = conflict
    if (!remote) return
    // Writing against the server's own revision replaces it with this plan.
    revisionRef.current = remote.revision
    setRevision(remote.revision)
    setConflict(null)
    knownRef.current = ''
    await send()
  }, [conflict, send])

  const takeRemote = useCallback((): void => {
    const remote = conflict
    if (!remote?.state || !account) return
    dispatch({ type: 'replace', state: remote.state })
    remember(remote.revision, account.email, remote.state)
    setConflict(null)
    setStatus('synced')
    setError('')
  }, [account, conflict, dispatch, remember])

  return { status, account, revision, lastSync, error, conflict, signIn, signOut, saveNow, keepLocal, takeRemote }
}
