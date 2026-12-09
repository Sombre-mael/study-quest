import { RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '../components/Button'

// How often an open app asks the server whether a newer build exists. The
// browser only does that on a navigation, which an installed app almost never
// does, so without this a phone could sit on an old build for days.
const CHECK_EVERY = 15 * 60 * 1000

/** The worker registration this tab is watching, shared with the buttons. */
let active: ServiceWorkerRegistration | null = null

/**
 * Lets the waiting worker take over. Its `controllerchange` listener (below)
 * then reloads the page, so the new build starts with a clean slate.
 */
function applyUpdate() {
  const waiting = active?.waiting
  if (!waiting) {
    window.location.reload()
    return
  }
  waiting.postMessage({ type: 'SKIP_WAITING' })
}

/**
 * Keeps an installed app on the latest deploy: registers the service worker,
 * checks for a new build on a timer, when the app comes back to the front, and
 * when the phone reconnects. A new build waits (registerType 'prompt', see
 * vite.config.ts) until the player taps "Recharger", so code never swaps under
 * a half-written card.
 */
export function UpdatePrompt() {
  const [ready, setReady] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const reloading = useRef(false)

  useEffect(() => {
    // The dev server serves no built worker: only a real build has one.
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

    let stopped = false

    const watch = (worker: ServiceWorker | null) => {
      if (!worker) return
      const settle = () => {
        // `controller` is null on the very first install: that build is not an
        // update, it is the app arriving for the first time.
        if (worker.state === 'installed' && navigator.serviceWorker.controller) setReady(true)
      }
      worker.addEventListener('statechange', settle)
      settle()
    }

    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .then((registration) => {
        if (stopped) return
        active = registration
        registration.addEventListener('updatefound', () => watch(registration.installing))
        // A build that finished downloading while the app was closed waits here.
        watch(registration.waiting)
      })
      .catch(() => undefined)

    const onControllerChange = () => {
      if (reloading.current) return
      reloading.current = true
      window.location.reload()
    }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)

    const check = () => {
      if (document.visibilityState !== 'visible') return
      // Offline, update() rejects: the next check simply tries again.
      void active?.update().catch(() => undefined)
    }
    const timer = window.setInterval(check, CHECK_EVERY)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    window.addEventListener('focus', check)

    return () => {
      stopped = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
      window.removeEventListener('focus', check)
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
    }
  }, [])

  if (!ready || dismissed) return null

  return (
    <div className="no-print fixed inset-x-3 bottom-[calc(70px_+_env(safe-area-inset-bottom))] z-[58] md:bottom-4">
      <div
        role="dialog"
        aria-label="Mise à jour disponible"
        className="on-light mx-auto flex max-w-[560px] items-start gap-3 border-2 border-[#10201f] bg-card px-3 py-3 text-ink shadow-card"
      >
        <span
          aria-hidden
          className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-[2px] bg-[#ffd166] text-[#10201f] [&_svg]:size-[18px]"
        >
          <RefreshCw />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[10px] tracking-[0.1em] uppercase">Nouvelle version</p>
          <p className="mt-1 text-[13.5px] leading-[1.35]">Elle est prête. Recharge pour l’avoir ; ton planning reste en place.</p>
          <div className="mt-2 flex items-center gap-3">
            <Button variant="primary" size="sm" onClick={applyUpdate}>
              Recharger
            </Button>
            <Button variant="link" size="sm" onClick={() => setDismissed(true)}>
              Plus tard
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
