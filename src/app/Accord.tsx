import { BellRing } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '../components/Button'
import { reminderHourOptions } from '../data'
import type { ISODate } from '../lib/dates'
import { enablePush } from '../lib/push'

// The first visit explains the deal once, in one screen, instead of asking for
// one thing at a time three days later. Two promises are made here: what the
// app does for you, and what leaves the phone. The browser still shows its own
// notification prompt — no page can skip it — but it comes after this screen,
// from a real click, so it is understood instead of dismissed.

const KEY = 'study-planner:accord'

export type Accord = { accepted: boolean; reminders: boolean; date: ISODate }

export function readAccord(): Accord | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Accord>
    if (parsed.accepted !== true) return null
    return {
      accepted: true,
      reminders: parsed.reminders === true,
      date: typeof parsed.date === 'string' ? parsed.date : '',
    }
  } catch {
    return null
  }
}

function writeAccord(value: Accord) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // Storage blocked: the screen comes back next visit, which is not harmful.
  }
}

/** The next hour that still leaves room for a session today. */
export function suggestHour(now: Date = new Date()): number {
  return reminderHourOptions.find((hour) => hour > now.getHours()) ?? 21
}

/**
 * Shown once, on the first visit, above everything. Both buttons let the player
 * in: the app is not held hostage for a permission the browser may refuse.
 */
export function AccordScreen({
  today,
  onAccept,
}: {
  today: ISODate
  /** Called with the reminder switch to store, or null when reminders are off. */
  onAccept: (reminderHour: number | null) => void
}) {
  const [hour, setHour] = useState(() => suggestHour())
  const [busy, setBusy] = useState<'yes' | 'later' | null>(null)
  const [note, setNote] = useState('')

  useEffect(() => {
    // Nothing to negotiate with an older browser: it would only refuse.
    if (!('Notification' in window) || !('serviceWorker' in navigator)) setNote('Ce navigateur ne reçoit pas de rappels : le reste de l’app fonctionne normalement.')
  }, [])

  const accept = async () => {
    setNote('')
    // Already refused once at browser level: nothing to ask, and nothing to wait for.
    if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
      writeAccord({ accepted: true, reminders: false, date: today })
      setNote('Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur, puis active les rappels dans les réglages de l’app.')
      return
    }
    setBusy('yes')
    const result = await enablePush()
    setBusy(null)
    if (!result.ok) {
      // The browser said no. The app is still usable; reminders can be turned on
      // later in the settings, once the site is allowed.
      writeAccord({ accepted: true, reminders: false, date: today })
      setNote(`${result.reason} Tu peux activer les rappels plus tard dans les réglages.`)
      return
    }
    writeAccord({ accepted: true, reminders: true, date: today })
    onAccept(hour)
  }

  const later = () => {
    setBusy('later')
    writeAccord({ accepted: true, reminders: false, date: today })
    onAccept(null)
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-[#012c29]/90 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bienvenue dans Study Quest"
        className="w-full max-w-[460px] border-2 border-[#10201f] bg-card p-5 text-ink shadow-[6px_6px_0_0_#10201f]"
      >
        <p className="text-[10px] font-semibold tracking-[0.18em] text-teal-700 uppercase">Première visite</p>
        <h1 className="font-display mt-2 text-[22px] leading-tight">Comment Study Quest marche</h1>
        <p className="mt-2 text-[13px] leading-[1.5] text-ink-soft">
          Tu choisis un objectif, tu le découpes en séances, et l’app suit ce qui avance. Les rappels sont là pour
          t’éviter de perdre le fil : ils nomment ta séance du jour et préviennent avant une épreuve.
        </p>

        <div className="mt-4 border-2 border-[#10201f]/20 bg-[#fff8e6] p-3">
          <p className="text-[12.5px] font-semibold">Ce que l’app demande</p>
          <ul className="mt-1.5 space-y-1.5 text-[12.5px] leading-[1.45] text-ink-soft">
            <li className="flex gap-2">
              <BellRing size={14} aria-hidden className="mt-0.5 shrink-0 text-[#b45309]" />
              <span>
                <strong className="font-semibold text-ink">Les rappels.</strong> Ton navigateur affichera une seule
                demande : accepte-la, sinon aucune notification ne peut arriver.
              </span>
            </li>
            <li>
              <strong className="font-semibold text-ink">Ce qui sort de ton téléphone :</strong> l’abonnement aux
              notifications, la phrase du rappel, son heure, le titre et la date des épreuves proches, et le jour de ta
              dernière visite. Tes objectifs, tes cartes et ton journal restent sur cet appareil.
            </li>
          </ul>
        </div>

        {note && (
          <p role="status" className="mt-3 text-[12.5px] leading-[1.45] font-medium text-[#b45309]">
            {note}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] text-ink-soft">Heure du rappel :</span>
          {reminderHourOptions.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === hour}
              onClick={() => setHour(option)}
              className={
                option === hour
                  ? 'border-2 border-[#10201f] bg-[#ffd166] px-2 py-0.5 text-[11.5px] font-semibold'
                  : 'border-2 border-[#10201f]/25 px-2 py-0.5 text-[11.5px] text-ink-soft hover:border-[#10201f]/60'
              }
            >
              {option} h
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button disabled={busy !== null} onClick={() => void accept()}>
            <BellRing aria-hidden className="size-[14px]!" />
            {busy === 'yes' ? 'Un instant…' : `D’accord, rappel à ${hour} h`}
          </Button>
          <Button variant="ghost" disabled={busy !== null} onClick={later}>
            Continuer sans rappels
          </Button>
        </div>
      </div>
    </div>
  )
}
