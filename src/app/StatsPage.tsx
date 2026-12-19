import { ArrowRight, CalendarCheck, ChartColumn, Clock, Flag, Flame, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'

import { Button } from '../components/Button'
import { BarChart, DayBars } from '../components/Charts'
import { DateBadge } from '../components/DateBadge'
import { EmptyState } from '../components/EmptyState'
import { Segmented } from '../components/Field'
import { Panel } from '../components/Panel'
import { StatTile } from '../components/StatTile'
import { SubjectChip } from '../components/SubjectChip'
import { ReadinessMeter } from '../components/ReadinessMeter'
import type { Item, LogEntry, Settings } from '../data'
import type { Quest } from '../lib/quest'
import { cx } from '../lib/cx'
import { addDays, dayLabel, dayRange, diffDays, fromISO, longDayLabel, type ISODate } from '../lib/dates'
import { formatDuration } from '../lib/format'
import { countdown, minutesBySubject, minutesOn, readiness, streak } from '../lib/insights'
import { Link, navigate } from '../lib/router'
import { useSubjects } from '../lib/subjects'
import { PageShell } from './PageShell'

type Range = 'Semaine' | '30 jours' | 'Tout'
const ranges: Range[] = ['Semaine', '30 jours', 'Tout']

/** Hours per subject, the streak, and a countdown to every test with how ready you are. */
export function StatsPage({
  items,
  log,
  settings,
  quest,
  today,
  onPlan,
}: {
  items: Item[]
  log: LogEntry[]
  settings: Settings
  /** The quests, for the three counts that matter more than minutes. */
  quest: Quest
  today: ISODate
  onPlan: () => void
}) {
  const { get } = useSubjects()
  const [range, setRange] = useState<Range>('Semaine')
  const from = range === 'Semaine' ? addDays(today, -6) : range === '30 jours' ? addDays(today, -29) : null

  const bySubject = useMemo(() => minutesBySubject(log, from, today), [log, from, today])
  const total = [...bySubject.values()].reduce((a, b) => a + b, 0)
  const doneIds = new Set(log.filter((l) => l.itemId && (!from || l.date >= from) && l.date <= today).map((l) => l.itemId))
  const doneCount = items.filter((i) => i.done && doneIds.has(i.id)).length
  const s = streak(log, today)
  const tests = items.filter((i) => i.kind === 'test' && i.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  const next = tests[0]

  const bars = [...bySubject.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, minutes]) => {
      const subj = get(id)
      return { id, label: subj.name, value: minutes, color: subj.color, lead: <SubjectChip subject={subj} size={20} /> }
    })

  const days = dayRange(addDays(today, -13), today).map((d) => ({
    date: d,
    label: longDayLabel(d),
    short: fromISO(d).toLocaleDateString('fr-FR', { weekday: 'narrow' }),
    value: minutesOn(log, d),
    today: d === today,
  }))
  const fortnight = days.reduce((a, d) => a + d.value, 0)
  const last14 = dayRange(addDays(today, -13), today)
  const studiedDays = new Set(log.map((l) => l.date))

  // Three counts, and only three. A notification opened is not one of them.
  const created = quest.goals.length
  const held = quest.goals.reduce(
    (sum, goal) =>
      sum + goal.attempts.filter((attempt) => attempt.outcome === 'worked').length + goal.steps.filter((step) => step.doneAt !== null).length,
    0,
  )
  const said = quest.goals.reduce((sum, goal) => sum + goal.attempts.filter((attempt) => attempt.note.length > 0).length, 0)

  return (
    <PageShell wide>
      <header className="chapter-scene progress-scene">
        <div className="chapter-copy">
          <h1>Mes <em>progrès</em></h1>
          <p>Depuis le début de ton aventure</p>
          <dl className="journey-counts">
            {[
              [created, created > 1 ? 'Quêtes créées' : 'Quête créée'],
              [held, held > 1 ? 'Pas accomplis' : 'Pas accompli'],
              [said, said > 1 ? 'Bilans écrits' : 'Bilan écrit'],
            ].map(([value, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <Link className="chapter-link" href={created ? '/revue' : '/'}>
            {created ? 'Faire le point sur ma semaine' : 'Créer ma première quête'} <ArrowRight size={17} aria-hidden />
          </Link>
        </div>
      </header>
      <div className="calendar-options">
        <h2>Mes séances</h2>
        <Segmented name="Période" tone="glass" value={range} options={ranges} onChange={setRange} />
      </div>
      <div className="stat-tiles grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatTile label="Temps travaillé" icon={<Clock />} value={total ? formatDuration(total) : '0 min'} caption={range === 'Tout' ? 'Depuis le début' : `Sur les ${range === 'Semaine' ? '7' : '30'} derniers jours`} />
        <StatTile
          label="Jours de suite"
          icon={<Flame />}
          delay={0.05}
          value={`${s.days} ${s.days === 1 ? 'jour' : 'jours'}`}
          caption={s.days === 0 ? 'Ta première séance lance la série' : s.studiedToday ? 'Journée d’aujourd’hui incluse' : 'Une séance aujourd’hui prolonge ta série'}
        >
          <div className="flex gap-[3px]" role="img" aria-label={`Jours travaillés : ${last14.filter((d) => studiedDays.has(d)).length} sur les 14 derniers`}>
            {last14.map((d) => (
              <span key={d} title={dayLabel(d)} className={cx('h-2 flex-1 rounded-[2px]', studiedDays.has(d) ? 'bg-teal-700' : 'bg-[#e3eaea]', d === today && 'ring-2 ring-teal-700/25')} />
            ))}
          </div>
        </StatTile>
        <StatTile label="Séances faites" icon={<CalendarCheck />} delay={0.1} value={doneCount} caption={range === 'Tout' ? 'Cochées depuis le début' : 'Cochées sur la période'} />
        <StatTile
          label="Prochaine échéance"
          icon={<Flag />}
          delay={0.15}
          value={next ? (diffDays(next.date, today) === 0 ? 'Aujourd’hui' : `${diffDays(next.date, today)} ${diffDays(next.date, today) === 1 ? 'jour' : 'jours'}`) : '—'}
          caption={next ? `${next.title}, ${dayLabel(next.date)}` : 'Aucune échéance planifiée'}
        />
      </div>

      {/* `grid-cols-1` is minmax(0,1fr): the implicit column would grow to the
          longest test title and push the whole page sideways on a phone. */}
      <div className="stats-charts">
        <Panel title="14 derniers jours" action={<span className="text-[13px] text-ink-soft tabular-nums">{formatDuration(fortnight || 0)}</span>}>
          {fortnight ? (
            <DayBars
              data={days}
              limit={settings.dailyLimit}
              format={formatDuration}
              label={`Minutes travaillées par jour sur les 14 derniers jours · ${days.map((d) => `${dayLabel(d.date)} ${d.value}`).join(', ')}`}
            />
          ) : (
            <EmptyState icon={<CalendarCheck />} title="Pas encore de séance sur ces 14 jours"
              body="Lance le minuteur ou valide une séance pour voir ton activité jour par jour."
              actions={<Button onClick={() => navigate('/planning')}>Ouvrir le planning</Button>} />
          )}
        </Panel>
        <Panel title="Temps par domaine" action={<span className="text-[13px] text-ink-soft tabular-nums">{formatDuration(total || 0)} au total</span>}>
          {bars.length ? (
            <BarChart data={bars} format={formatDuration} label={`Minutes travaillées par domaine, ${range.toLowerCase()}`} />
          ) : (
            <EmptyState icon={<ChartColumn />} title="Aucune séance sur la période" body="Le temps consacré à chaque domaine apparaîtra ici après ta première séance." />
          )}
        </Panel>

      </div>
      <Panel className="mt-5" title="Échéances à venir" action={tests.length > 0 && <Button variant="secondary" size="sm" onClick={onPlan}><Sparkles />Préparer une échéance</Button>}>
          {tests.length ? (
            <ul className="divide-y divide-line">
              {tests.map((t, i) => {
                const r = readiness(t, items, log, today)
                return (
                  <motion.li
                    key={t.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34, delay: 0.05 * i }}
                    className="relative py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <DateBadge date={t.date} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-medium">
                          <button
                            type="button"
                            onClick={() => navigate(`/planning?d=${t.date}`)}
                            aria-label={`${t.title}, ouvrir dans le planning`}
                            className="block w-full truncate text-left after:absolute after:inset-0 after:rounded-[2px] after:content-[''] hover:underline"
                          >
                            {t.title}
                          </button>
                        </p>
                        <p className="text-[13px] text-ink-soft">
                          {countdown(t.date, today)} · {formatDuration(r.studied)} sur {formatDuration(r.target)} travaillées
                        </p>
                      </div>
                      <SubjectChip subject={t.subject} size={22} />
                    </div>
                    <div className="mt-2.5">
                      <ReadinessMeter value={r} />
                    </div>
                  </motion.li>
                )
              })}
            </ul>
          ) : (
            <EmptyState icon={<Flag />} title="Aucune échéance à venir" body="Choisis une date et le planning répartira les séances pour t’y préparer." actions={<Button onClick={onPlan}>Préparer une échéance</Button>} />
          )}
      </Panel>
    </PageShell>
  )
}
