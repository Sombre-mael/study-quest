import { ArrowRight, Compass } from 'lucide-react'

import { Link } from '../lib/router'

/** Shortcuts for a new planner. The calendar itself is usable from day one. */
export function Onboarding({ onSample }: { onSample?: () => void }) {
  return (
    <aside className="planner-start trail-wrap">
      <Compass size={21} aria-hidden />
      <Link href="/">Retrouver mes objectifs <ArrowRight size={16} aria-hidden /></Link>
      {onSample && <button type="button" onClick={onSample}>Charger un exemple</button>}
    </aside>
  )
}
