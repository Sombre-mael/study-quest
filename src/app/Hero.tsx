import { CalendarPlus, Flag } from 'lucide-react'

import type { Item } from '../data'
import { longDayLabel, type ISODate } from '../lib/dates'
import { formatDuration } from '../lib/format'

export function Hero({ items, today, onAdd, onPlan }: {
  items: Item[]
  today: ISODate
  onAdd: () => void
  onPlan: () => void
}) {
  const remaining = items.filter((item) => item.date === today && item.kind === 'session' && !item.done)
  const duration = remaining.reduce((sum, item) => sum + item.minutes, 0)
  const next = items.filter((item) => item.kind === 'session' && !item.done && item.date > today)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  return (
    <header className="chapter-scene planner-scene trail-wrap">
      <div className="chapter-copy">
        <h1>Mon <em>planning</em></h1>
        <p>{remaining.length
          ? `Aujourd’hui, il te reste ${remaining.length} séance${remaining.length > 1 ? 's' : ''} pour un total de ${formatDuration(duration)}.`
          : next ? `Prochaine séance le ${longDayLabel(next.date)} · ${next.title}`
          : 'Choisis un moment pour ta prochaine séance ou répartis ton travail avant une échéance.'}</p>
        <div className="chapter-actions">
          <button className="trail-cta" onClick={onAdd}><CalendarPlus size={18} aria-hidden />Nouvelle séance</button>
          <button className="step-alt" onClick={onPlan}><Flag size={17} aria-hidden />Préparer une échéance</button>
        </div>
      </div>
    </header>
  )
}
