import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

import type { Item, Settings } from '../data'
import { addDays, dayRange, type ISODate } from '../lib/dates'
import { useDayDnd } from './dnd'
import { DayColumn } from './DayColumn'
import type { CardActions } from './SessionCard'

export function Board({
  items,
  today,
  actions,
  onAdd,
  onMove,
  focusDate,
  settings,
}: {
  items: Item[]
  settings: Settings
  /** Open with this day in view (from ?d= in the URL). */
  focusDate?: ISODate | null
  today: ISODate
  actions: CardActions
  onAdd: (date: ISODate) => void
  onMove: (id: string, date: ISODate, index: number) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const { hotDay, onDragMove, onDrop } = useDayDnd(onMove, scroller)

  const days = useMemo(() => {
    const dates = items.map((i) => i.date).sort()
    if (focusDate) dates.push(focusDate)
    dates.sort()
    const earliest = dates[0] && dates[0] < addDays(today, -2) ? dates[0] : addDays(today, -2)
    const floor = focusDate && focusDate < addDays(today, -7) ? addDays(focusDate, -2) : addDays(today, -7)
    const from = earliest < floor ? floor : earliest
    const latest = dates[dates.length - 1]
    const to = latest && latest > addDays(today, 10) ? addDays(latest, 2) : addDays(today, 12)
    return dayRange(from, to)
  }, [items, today, focusDate])

  const byDay = useMemo(() => {
    const m = new Map<ISODate, Item[]>()
    for (const it of items) m.set(it.date, [...(m.get(it.date) ?? []), it])
    for (const list of m.values()) list.sort((a, b) => a.order - b.order)
    return m
  }, [items])

  const [edges, setEdges] = useState({ start: false, end: false })
  const updateEdges = useCallback(() => {
    const el = scroller.current
    if (!el || !el.clientWidth) return
    const start = el.scrollLeft < 1
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
  }, [])

  // A new card can change the height. Only a width change should recenter the strip.
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    let width = 0
    const align = () => {
      if (width === el.clientWidth) return
      width = el.clientWidth
      const date = addDays(focusDate ?? today, width < 780 ? 0 : -1)
      const col = el.querySelector<HTMLElement>(`[data-day="${date}"]`)
      if (col) el.scrollTo({ left: col.offsetLeft, behavior: 'instant' })
      updateEdges()
    }
    const observer = new ResizeObserver(align)
    observer.observe(el)
    align()
    return () => observer.disconnect()
  }, [today, focusDate, updateEdges])

  useLayoutEffect(updateEdges, [days, updateEdges])

  const move = (direction: number) => {
    const el = scroller.current
    const first = el?.children[0] as HTMLElement | undefined
    const second = el?.children[1] as HTMLElement | undefined
    if (!el || !first || !second) return
    const step = second.offsetLeft - first.offsetLeft
    el.scrollBy({ left: direction * step, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }

  // Mouse users can grab the row's background and drag it sideways.
  const pan = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    if ((e.target as HTMLElement).closest('[data-card], button')) return
    pan.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pan.current
    if (!p) return
    const dx = e.clientX - p.x
    if (!p.moved && Math.abs(dx) < 4) return
    if (!p.moved) {
      p.moved = true
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.dataset.panning = 'true'
    }
    e.currentTarget.scrollLeft = p.left - dx
  }
  const endPan = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pan.current) return
    pan.current = null
    const el = e.currentTarget
    // Re-enabling snap lets the browser settle on the nearest column.
    const left = el.scrollLeft
    delete el.dataset.panning
    el.scrollLeft = left
  }

  return (
    <>
      <button className="day-arrow prev" type="button" disabled={edges.start} aria-label="Jour précédent" onClick={() => move(-1)}>
        <ChevronLeft size={20} aria-hidden />
      </button>
      <button className="day-arrow next" type="button" disabled={edges.end} aria-label="Jour suivant" onClick={() => move(1)}>
        <ChevronRight size={20} aria-hidden />
      </button>
      <div
        ref={scroller}
        role="region"
        aria-label="Jours d’étude"
        onScroll={updateEdges}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        className="board-scroller relative flex flex-1 gap-(--col-gap) overflow-x-auto overflow-y-hidden pb-[13px]"
      >
        {days.map((date, i) => (
          <DayColumn
            key={date}
            date={date}
            index={i}
            isToday={date === today}
            isPast={date < today}
            items={byDay.get(date) ?? []}
            limit={settings.dailyLimit}
            hot={hotDay === date}
            actions={actions}
            onAdd={onAdd}
            onDragMove={onDragMove}
            onDrop={onDrop}
          />
        ))}
      </div>
    </>
  )
}
