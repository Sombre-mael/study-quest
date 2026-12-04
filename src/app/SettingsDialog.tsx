import { useEffect, useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { FieldGroup, Segmented } from '../components/Field'
import { breakOptions, dailyGoalOptions, dailyLimitOptions, focusOptions, type Settings } from '../data'
import { formatDuration } from '../lib/format'
import { cx } from '../lib/cx'

/** Daily limit, the focus timer's rhythm, and the one dormant-quest reminder. */
export function SettingsDialog({
  open,
  settings,
  onClose,
  onSave,
}: {
  open: boolean
  settings: Settings
  onClose: () => void
  onSave: (s: Settings) => void
}) {
  const [draft, setDraft] = useState(settings)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (open) {
      setDraft(settings)
      setNotice('')
    }
  }, [open, settings])

  // Browsers only grant notifications from a real gesture, so the switch asks
  // the moment it is flipped — never on load, never on a timer.
  const toggleDormant = async () => {
    setNotice('')
    if (draft.remindDormant) {
      setDraft((d) => ({ ...d, remindDormant: false }))
      return
    }
    if (!('Notification' in window)) {
      setNotice('Ce navigateur ne sait pas afficher de rappel.')
      return
    }
    if (Notification.permission === 'denied') {
      setNotice('Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur, puis réessaie.')
      return
    }
    // Some browsers leave the request pending instead of answering: the switch
    // must never hang on a promise that will not settle.
    const permission =
      Notification.permission === 'granted'
        ? 'granted'
        : await new Promise<string>((resolve) => {
            const timer = window.setTimeout(() => resolve('timeout'), 4000)
            Notification.requestPermission()
              .then((value) => {
                window.clearTimeout(timer)
                resolve(value)
              })
              .catch(() => {
                window.clearTimeout(timer)
                resolve('denied')
              })
          })
    if (permission !== 'granted') {
      setNotice(
        permission === 'timeout'
          ? 'Le navigateur n’a pas répondu. Réessaie depuis l’app installée ou dans les réglages du navigateur.'
          : 'Le navigateur a refusé. Autorise les notifications pour ce site, puis réessaie.',
      )
      return
    }
    setDraft((d) => ({ ...d, remindDormant: true }))
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Réglages du planning"
      description="Une limite quotidienne signale les journées trop chargées ; l’objectif du jour débloque le coffre. Le minuteur découpe chaque séance en blocs avec des pauses."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} className="ml-auto">
            Annuler
          </Button>
          <Button onClick={() => onSave(draft)}>Enregistrer</Button>
        </>
      }
    >
      <div className="space-y-5 pb-3">
        <FieldGroup label="Limite quotidienne" hint={draft.dailyLimit ? `${formatDuration(draft.dailyLimit)} par jour` : 'Désactivée'}>
          <Segmented
            name="Limite quotidienne"
            value={draft.dailyLimit}
            options={dailyLimitOptions}
            onChange={(v) => setDraft((d) => ({ ...d, dailyLimit: v }))}
            format={(v) => (v ? formatDuration(v).replace(' min', ' min') : 'Aucune')}
          />
        </FieldGroup>
        <FieldGroup label="Objectif du jour" hint="Atteindre cet objectif débloque le coffre du jour">
          <Segmented name="Objectif du jour" value={draft.dailyGoal} options={dailyGoalOptions} onChange={(v) => setDraft((d) => ({ ...d, dailyGoal: v }))} format={(v) => `${v} min`} />
        </FieldGroup>
        <FieldGroup label="Bloc de concentration">
          <Segmented name="Bloc de concentration" value={draft.focusMinutes} options={focusOptions} onChange={(v) => setDraft((d) => ({ ...d, focusMinutes: v }))} format={(v) => `${v} min`} />
        </FieldGroup>
        <FieldGroup label="Pause">
          <Segmented name="Pause" value={draft.breakMinutes} options={breakOptions} onChange={(v) => setDraft((d) => ({ ...d, breakMinutes: v }))} format={(v) => `${v} min`} />
        </FieldGroup>

        <FieldGroup label="Rappel doux" hint={draft.remindDormant ? 'Activé' : 'Désactivé'}>
          <div className="flex items-start gap-3 border-2 border-[#10201f]/15 bg-[#fff8e6] p-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-ink">Quand une quête dort</p>
              <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-soft">
                Une notification locale après 12 jours sans le moindre acte — une par jour au plus, et une même quête n’est rappelée qu’une fois par semaine. Rien n’est envoyé : c’est ton navigateur qui l’affiche.
              </p>
              <p className="mt-1.5 text-[11.5px] text-ink-soft">Elle arrive à l’ouverture de l’app, jamais quand elle est fermée.</p>
              {notice && (
                <p role="status" className="mt-2 text-[12.5px] font-medium text-[#b91c1c]">
                  {notice}
                </p>
              )}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.remindDormant}
              aria-label="Rappel quand une quête dort"
              onClick={() => void toggleDormant()}
              className={cx(
                'relative mt-0.5 h-7 w-12 shrink-0 border-2 border-[#10201f] transition-colors',
                draft.remindDormant ? 'bg-teal-700' : 'bg-[#e6e0d0]',
              )}
            >
              <span
                aria-hidden
                className={cx(
                  'absolute top-0.5 size-5 border-2 border-[#10201f] transition-[left]',
                  draft.remindDormant ? 'left-[22px] bg-white' : 'left-0.5 bg-white',
                )}
              />
            </button>
          </div>
        </FieldGroup>
      </div>
    </Dialog>
  )
}
