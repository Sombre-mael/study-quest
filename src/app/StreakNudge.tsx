import { BellRing, Flame, X } from 'lucide-react'
import { useState } from 'react'

import { Button } from '../components/Button'
import type { Settings } from '../data'
import type { ISODate } from '../lib/dates'
import { enablePush } from '../lib/push'

// The streak is the habit. This strip only appears while it can still be saved:
// the day has started, nothing has been studied yet, and the run is alive. It
// asks for reminders right here, in the gesture — not in a settings screen
// nobody opens — and it goes quiet by itself the moment a session is ticked.

const KEY = 'study-planner:streak-nudge'

function readDismissed(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function dismiss(date: ISODate) {
  try {
    localStorage.setItem(KEY, date)
  } catch {
    // Storage blocked: the strip simply comes back, which costs nothing.
  }
}

export function StreakNudge({
  days,
  today,
  studiedToday,
  settings,
  onEnable,
}: {
  days: number
  today: ISODate
  studiedToday: boolean
  settings: Settings
  /** Called once the browser accepted notifications, with the hour to use. */
  onEnable: (hour: number) => void
}) {
  const [hidden, setHidden] = useState(() => readDismissed() === today)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  if (hidden || studiedToday || days < 1 || settings.remindDaily) return null

  const ask = async () => {
    setBusy(true)
    setNote('')
    const result = await enablePush()
    setBusy(false)
    if (!result.ok) {
      setNote(result.reason)
      return
    }
    const hour = 18
    onEnable(hour)
    setNote(`C’est noté : un rappel chaque jour à ${hour} h.`)
  }

  return (
    <div className="no-print mx-auto w-full max-w-[780px] px-4 pb-2">
      <div className="flex items-center gap-3 border-2 border-[#10201f] bg-[#fff3cd] px-3 py-2 text-ink shadow-[3px_3px_0_0_#10201f]">
        <span className="grid size-8 shrink-0 place-items-center bg-[#ffd166] shadow-[inset_0_0_0_2px_#10201f]">
          <Flame size={16} aria-hidden className="text-[#b45309]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-tight font-semibold">
            Série de {days} {days === 1 ? 'jour' : 'jours'} — elle s’éteint à minuit
          </p>
          <p className={`text-[11.5px] leading-tight ${note ? 'text-[#b45309]' : 'text-ink-soft'}`}>
            {note || 'Un rappel chaque soir : tu ne perdras plus une série par oubli.'}
          </p>
        </div>
        <Button size="sm" disabled={busy} onClick={() => void ask()} className="shrink-0">
          <BellRing aria-hidden className="size-[14px]!" />
          Me rappeler
        </Button>
        <button
          type="button"
          aria-label="Masquer pour aujourd’hui"
          onClick={() => {
            dismiss(today)
            setHidden(true)
          }}
          className="grid size-6 shrink-0 place-items-center text-ink-soft hover:text-ink"
        >
          <X size={14} aria-hidden />
        </button>
      </div>
    </div>
  )
}
