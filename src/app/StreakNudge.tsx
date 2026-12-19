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
    <aside className="study-reminder trail-wrap no-print">
      <Flame size={19} aria-hidden />
      <div>
        <p>{days} jour{days > 1 ? 's' : ''} de suite</p>
        <p role="status">{note || 'Un rappel à 18 h pour penser à ta séance ?'}</p>
      </div>
      <Button variant="glass" size="sm" disabled={busy} onClick={() => void ask()}>
        <BellRing size={15} aria-hidden />
        Me rappeler
      </Button>
      <button
        type="button"
        aria-label="Masquer pour aujourd’hui"
        onClick={() => {
          dismiss(today)
          setHidden(true)
        }}
        className="grid size-10 shrink-0 place-items-center text-white/75 hover:text-white"
      >
        <X size={14} aria-hidden />
      </button>
    </aside>
  )
}
