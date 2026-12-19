import { AlertTriangle, CalendarDays, Sparkles } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, FieldGroup, Input, Segmented, SubjectPicker } from '../components/Field'
import { DurationPill } from '../components/Pill'
import { SubjectChip } from '../components/SubjectChip'
import { copy, durationOptions, totalOptions, type Item, type Settings } from '../data'
import { addDays, dayLabel, diffDays, type ISODate } from '../lib/dates'
import { formatDuration } from '../lib/format'
import { dayLoad } from '../lib/insights'
import { buildPlan, type Plan } from '../lib/plan'
import { isOpenGoal, type Quest } from '../lib/quest'
import { useSubjects } from '../lib/subjects'

export function PlanDialog({
  open,
  onClose,
  today,
  existing,
  onConfirm,
  onReset,
  items,
  settings,
  quest,
}: {
  /** Current cards, to warn when the plan overfills a day. */
  items: Item[]
  settings: Settings
  /** Open quests, so an échéance can serve one objective. */
  quest: Quest
  open: boolean
  onClose: () => void
  today: ISODate
  /** Set when re-planning an existing test. */
  existing: Item | null
  onConfirm: (plan: Plan) => void
  onReset?: () => void
}) {
  const { list, get } = useSubjects()
  const fallback = list[0]?.id ?? ''
  const [subject, setSubject] = useState(fallback)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(addDays(today, 5))
  const [total, setTotal] = useState(180)
  const [length, setLength] = useState(45)
  const [goalId, setGoalId] = useState('')
  const goals = quest.goals.filter(isOpenGoal)

  useEffect(() => {
    if (!open) return
    setSubject(existing?.subject ?? fallback)
    setTitle(existing?.title ?? '')
    // Re-planning keeps the quest the earlier sessions already served.
    setGoalId(existing?.goalId ?? items.find((it) => it.testId === existing?.id && it.goalId)?.goalId ?? '')
    setDate(existing && existing.date > today ? existing.date : addDays(today, 5))
    // Only when the dialog opens; edits to the subject list mid-dialog keep the choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, existing, today])

  const name = get(subject).name
  const plan = useMemo(
    () => buildPlan({ subject, subjectName: name, title, testDate: date, totalMinutes: total, sessionMinutes: length, today, goalId: goalId || undefined }),
    [subject, name, title, date, total, length, today, goalId],
  )
  const servedGoal = goals.find((goal) => goal.id === goalId)
  // A quest carries its own domain: picking one moves the échéance with it.
  const pickGoal = (id: string) => {
    setGoalId(id)
    const goal = goals.find((it) => it.id === id)
    if (goal && list.some((s) => s.id === goal.domainId)) setSubject(goal.domainId)
  }
  const overDays = useMemo(() => {
    if (!settings.dailyLimit) return 0
    return plan.days.filter((d) => {
      const extra = plan.sessions.filter((s) => s.date === d).reduce((a, s) => a + s.minutes, 0)
      const keep = existing ? items.filter((i) => !(i.testId === existing.id && !i.done)) : items
      return extra > 0 && dayLoad(keep, d) + extra > settings.dailyLimit
    }).length
  }, [plan, items, settings.dailyLimit, existing])
  const tooSoon = diffDays(date, today) < 1
  const grouped = useMemo(() => {
    const m = new Map<ISODate, Item[]>()
    for (const s of plan.sessions) m.set(s.date, [...(m.get(s.date) ?? []), s])
    return [...m.entries()]
  }, [plan])

  const confirm = () => {
    if (tooSoon) return
    if (existing) {
      plan.test.id = existing.id
      for (const s of plan.sessions) s.testId = existing.id
    }
    onConfirm(plan)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={existing ? `Replanifier ${existing.title}` : copy.planTitle}
      description={copy.planIntro}
      width={560}
      footer={
        <>
          {!existing && onReset && (
            <Button variant="link" size="sm" onClick={onReset} className="mr-auto">
              {copy.resetDemo}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} className={existing ? 'ml-auto' : undefined}>
            Annuler
          </Button>
          <Button onClick={confirm} disabled={tooSoon}>
            <Sparkles />
            {existing ? 'Remplacer les séances' : copy.planConfirm}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          confirm()
        }}
      >
        <FieldGroup label="Domaine de vie" hint="où cette échéance compte">
          <SubjectPicker value={subject} onChange={setSubject} />
        </FieldGroup>
        {goals.length > 0 && (
          <Field label="Quête servie par cette échéance" hint="facultatif">
            <select
              value={goalId}
              onChange={(e) => pickGoal(e.target.value)}
              className="h-11 w-full rounded-[2px] border-2 border-[#10201f] bg-white px-2 text-[14px] text-ink"
            >
              <option value="">Aucune — les séances vont au terrain</option>
              {goals.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.title}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-[1fr_170px]">
          <Field label="Nom de l’échéance">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Parler 10 minutes sans notes" />
          </Field>
          <Field label="Date de l’échéance">
            <Input type="date" value={date} min={addDays(today, 1)} onChange={(e) => e.target.value && setDate(e.target.value)} required />
          </Field>
        </div>
        <FieldGroup label="Temps pour préparer" hint={formatDuration(total)}>
          <Segmented name="Temps pour préparer" value={total} options={totalOptions} onChange={setTotal} format={(v) => `${v / 60}h`} />
        </FieldGroup>
        <FieldGroup label="Durée d’une séance">
          <Segmented name="Durée d’une séance" value={length} options={durationOptions} onChange={setLength} format={(v) => (v < 60 ? `${v} min` : formatDuration(v))} />
        </FieldGroup>
        <button type="submit" hidden />
      </form>

      <div className="mt-5 mb-3 rounded-[2px] bg-[#f3f6f6] p-3 shadow-[inset_0_0_0_1px_#e3e9e9]">
        <p className="flex items-center gap-2 px-1 pb-2 text-[13px] font-medium text-ink-soft">
          <CalendarDays size={15} />
          {tooSoon
            ? 'Choisis une date après aujourd’hui.'
            : `${plan.sessions.length} séances sur ${plan.days.length} ${plan.days.length === 1 ? 'jour' : 'jours'}, puis l’échéance le ${dayLabel(date)}`}
        </p>
        {servedGoal && (
          <p className="mb-2 px-1 text-[12.5px] leading-[1.4] text-teal-900">
            Chaque séance compte sur « {servedGoal.title} » : son acte arrive sur cet objectif, pas sur le terrain.
          </p>
        )}
        {!tooSoon && overDays > 0 && (
          <p className="mb-2 flex items-start gap-2 rounded-[2px] bg-flag px-2.5 py-2 text-[13px] leading-[1.4] text-flag-ink">
            <AlertTriangle size={15} className="mt-px shrink-0" aria-hidden />
            {overDays} {overDays === 1 ? 'jour dépasse' : 'jours dépassent'} ta limite quotidienne de {formatDuration(settings.dailyLimit)}. Utilise « Rééquilibrer » sur le planning pour répartir.
          </p>
        )}
        <motion.ul layout className="space-y-1.5">
          <AnimatePresence initial={false} mode="popLayout">
            {grouped.map(([day, sessions]) => (
              <motion.li
                key={day + sessions.length + subject}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="flex items-center gap-3 rounded-[2px] bg-white px-2.5 py-2 shadow-[0_1px_2px_rgb(0_0_0/0.05)]"
              >
                <span className="w-[52px] shrink-0 text-[13px] font-medium text-ink-soft">{dayLabel(day)}</span>
                <SubjectChip subject={subject} size={22} />
                <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink">
                  {sessions
                    .map((s, i) => {
                      const t = s.title.replace(`${name} – `, '')
                      return i === 0 ? t[0]!.toUpperCase() + t.slice(1) : t
                    })
                    .join(' + ')}
                </span>
                <DurationPill minutes={sessions.reduce((a, s) => a + s.minutes, 0)} />
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      </div>
    </Dialog>
  )
}
