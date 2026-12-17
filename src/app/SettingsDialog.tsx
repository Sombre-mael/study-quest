import { useEffect, useState, type ReactNode } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { FieldGroup, Segmented } from '../components/Field'
import { breakOptions, catchUpHourOptions, dailyGoalOptions, dailyLimitOptions, focusOptions, reminderHourOptions, type Settings } from '../data'
import { formatDuration } from '../lib/format'
import { cx } from '../lib/cx'
import { enablePush, pushStatus, sendTestPush, serverKey, syncPush, type PushOutcome, type PushStatus } from '../lib/push'

/** A pixel switch, drawn the same wherever a setting needs one. */
function Switch({
  on,
  label,
  busy = false,
  onToggle,
}: {
  on: boolean
  label: string
  busy?: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-busy={busy}
      disabled={busy}
      onClick={onToggle}
      className={cx(
        'relative mt-0.5 h-7 w-12 shrink-0 border-2 border-[#10201f] transition-colors disabled:opacity-60',
        on ? 'bg-teal-700' : 'bg-[#e6e0d0]',
      )}
    >
      <span
        aria-hidden
        className={cx('absolute top-0.5 size-5 border-2 border-[#10201f] bg-white transition-[left]', on ? 'left-[22px]' : 'left-0.5')}
      />
    </button>
  )
}

/** The long explanation, one tap away. Closed by default. */
function Why({ children }: { children: ReactNode }) {
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-[12px] font-medium text-ink-soft underline-offset-[3px] hover:text-ink hover:underline">Pourquoi ?</summary>
      <p className="mt-1 text-[12px] leading-[1.45] text-ink-soft">{children}</p>
    </details>
  )
}

/** Daily limit, the focus timer's rhythm, and the three reminders. */
export function SettingsDialog({
  open,
  settings,
  onClose,
  onSave,
  dormantReady,
}: {
  open: boolean
  settings: Settings
  onClose: () => void
  onSave: (s: Settings) => void
  /** False until a first gesture exists or a session is planned. */
  dormantReady: boolean
}) {
  const [draft, setDraft] = useState(settings)
  const [notice, setNotice] = useState('')
  const [status, setStatus] = useState<PushStatus>('off')
  const [busy, setBusy] = useState<'dormant' | 'daily' | 'catchup' | null>(null)
  const [test, setTest] = useState<PushOutcome | null>(null)
  useEffect(() => {
    if (!open) return
    setDraft(settings)
    setNotice('')
    setTest(null)
    let live = true
    void pushStatus().then((value) => {
      if (live) setStatus(value)
    })
    return () => {
      live = false
    }
  }, [open, settings])

  // Browsers only grant notifications from a real gesture, so a switch asks the
  // moment it is flipped — never on load, never on a timer.
  const askPermission = async (): Promise<boolean> => {
    if (!('Notification' in window)) {
      setNotice('Ce navigateur ne sait pas afficher de rappel.')
      return false
    }
    if (Notification.permission === 'denied') {
      setNotice('Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur, puis réessaie.')
      return false
    }
    if (Notification.permission === 'granted') return true
    // Some browsers leave the request pending instead of answering.
    const permission = await new Promise<string>((resolve) => {
      const timer = window.setTimeout(() => resolve('timeout'), 6000)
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
    if (permission === 'granted') return true
    setNotice(
      permission === 'timeout'
        ? 'Le navigateur n’a pas répondu. Réessaie depuis l’app installée ou dans les réglages du navigateur.'
        : 'Le navigateur a refusé. Autorise les notifications pour ce site, puis réessaie.',
    )
    return false
  }

  /** With a Worker behind the app, subscribe for real push; without one, fall back to the local reminder. */
  const subscribe = async (): Promise<boolean> => {
    if (await serverKey()) {
      const result = await enablePush()
      if (!result.ok) {
        setNotice(result.reason)
        return false
      }
      setStatus('on')
      return true
    }
    const granted = await askPermission()
    if (!granted) return false
    setStatus('unconfigured')
    setNotice('Rappels serveur non déployés : la notification n’arrivera qu’à l’ouverture de l’app.')
    return true
  }

  const toggleDormant = async () => {
    setNotice('')
    setTest(null)
    if (draft.remindDormant) {
      setDraft((d) => ({ ...d, remindDormant: false }))
      // Drop the queued sleeping-quest date only: the daily reminder keeps its
      // hour, and the server leaves every field this call omits untouched.
      void syncPush({ remindOn: null })
      return
    }
    setBusy('dormant')
    const ok = await subscribe()
    setBusy(null)
    if (!ok) return
    setDraft((d) => ({ ...d, remindDormant: true }))
  }

  const toggleDaily = async () => {
    setNotice('')
    setTest(null)
    if (draft.remindDaily) {
      setDraft((d) => ({ ...d, remindDaily: false }))
      // Cut the daily hour only; a sleeping-quest date already queued stays.
      void syncPush({ dailyHour: null })
      return
    }
    setBusy('daily')
    const ok = await subscribe()
    setBusy(null)
    if (!ok) return
    setDraft((d) => ({ ...d, remindDaily: true }))
  }

  const toggleCatchUp = async () => {
    setNotice('')
    setTest(null)
    if (draft.remindCatchUp) {
      setDraft((d) => ({ ...d, remindCatchUp: false }))
      // Cut the evening hour only; the daily one and the quest date stay.
      void syncPush({ catchUpHour: null })
      return
    }
    setBusy('catchup')
    const ok = await subscribe()
    setBusy(null)
    if (!ok) return
    setDraft((d) => ({ ...d, remindCatchUp: true }))
  }

  const testReminder = async () => {
    setBusy('dormant')
    setTest(await sendTestPush())
    setBusy(null)
  }

  const stateLine =
    status === 'on'
      ? 'Rappels serveur actifs : ils arrivent même app fermée. Seuls le titre de la quête, la phrase du rappel et son heure quittent ton appareil.'
      : status === 'unconfigured'
        ? 'Rappel local seulement : il arrive à l’ouverture de l’app, jamais quand elle est fermée.'
        : status === 'denied'
          ? 'Les notifications sont bloquées pour ce site. Chrome : l’icône à gauche de l’adresse, puis Notifications → Autoriser. iPhone : Réglages, puis Study Quest, puis Notifications.'
          : status === 'unsupported'
            ? 'Ce navigateur ne sait pas recevoir de rappel serveur.'
            : 'Active un rappel pour le recevoir même quand l’app est fermée.'

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Réglages du planning"
      description="Limite quotidienne, objectif du jour, minuteur et rappels."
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
        <FieldGroup label="Objectif du jour" hint="Débloque le coffre du jour">
          <Segmented name="Objectif du jour" value={draft.dailyGoal} options={dailyGoalOptions} onChange={(v) => setDraft((d) => ({ ...d, dailyGoal: v }))} format={(v) => `${v} min`} />
        </FieldGroup>
        <FieldGroup label="Bloc de concentration">
          <Segmented name="Bloc de concentration" value={draft.focusMinutes} options={focusOptions} onChange={(v) => setDraft((d) => ({ ...d, focusMinutes: v }))} format={(v) => `${v} min`} />
        </FieldGroup>
        <FieldGroup label="Pause">
          <Segmented name="Pause" value={draft.breakMinutes} options={breakOptions} onChange={(v) => setDraft((d) => ({ ...d, breakMinutes: v }))} format={(v) => `${v} min`} />
        </FieldGroup>

        <FieldGroup label="Rappels">
          <div className="divide-y-2 divide-[#10201f]/10 border-2 border-[#10201f]/15 bg-[#fff8e6]">
            <div className="p-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-ink">Rappel du jour</p>
                  <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-soft">Chaque jour à {draft.remindHour} h, pour faire ton premier pas.</p>
                  <Why>
                    Un rappel à l’heure que tu choisis. Il compte les jours d’affilée et les minutes qui manquent, et se tait le jour où tu as déjà étudié.
                  </Why>
                </div>
                <Switch on={draft.remindDaily} label="Rappel du jour" busy={busy === 'daily'} onToggle={() => void toggleDaily()} />
              </div>
              {draft.remindDaily && (
                <div className="mt-3">
                  <Segmented
                    name="Heure du rappel"
                    value={draft.remindHour}
                    options={reminderHourOptions}
                    onChange={(v) => setDraft((d) => ({ ...d, remindHour: v }))}
                    format={(v) => `${v} h`}
                  />
                </div>
              )}
            </div>

            <div className="p-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-ink">Rattrapage du soir</p>
                  <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-soft">À {draft.catchUpHour} h, si rien n’a été étudié ce jour-là.</p>
                  <Why>
                    Un second rappel, le soir, seulement quand rien n’a encore été étudié. Deux notifications par jour au maximum, jamais après 21 h 30.
                  </Why>
                </div>
                <Switch on={draft.remindCatchUp} label="Rattrapage du soir" busy={busy === 'catchup'} onToggle={() => void toggleCatchUp()} />
              </div>
              {draft.remindCatchUp && (
                <div className="mt-3">
                  <Segmented
                    name="Heure du rattrapage"
                    value={draft.catchUpHour}
                    options={catchUpHourOptions}
                    onChange={(v) => setDraft((d) => ({ ...d, catchUpHour: v }))}
                    format={(v) => `${v} h`}
                  />
                </div>
              )}
            </div>

            <div className="p-3">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-ink">Quand une quête dort</p>
                  <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-soft">Après 12 jours sans le moindre geste.</p>
                  <Why>
                    Une notification après 12 jours sans le moindre acte — une par jour au plus, et une même quête n’est rappelée qu’une fois par semaine.
                  </Why>
                </div>
                <Switch on={draft.remindDormant} label="Rappel quand une quête dort" busy={busy === 'dormant'} onToggle={() => void toggleDormant()} />
              </div>
              {!dormantReady && (
                <div className="mt-3 border-2 border-[#10201f]/20 bg-[#eef6f5] p-3">
                  <p className="text-[13.5px] font-semibold text-ink">Ton premier pas d’abord</p>
                  <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-soft">
                    Ce rappel-ci attend ton premier geste, ou une séance prévue : une quête jamais commencée n’a rien à rappeler. Le rappel quotidien et le
                    rattrapage du soir marchent déjà.
                  </p>
                </div>
              )}
            </div>

            <div className="p-3">
              <p className="text-[11.5px] text-ink-soft">{stateLine}</p>
              {status === 'on' && (
                <Button variant="ghost" size="sm" className="mt-2" disabled={busy !== null} onClick={() => void testReminder()}>
                  Envoyer un rappel de test
                </Button>
              )}
              {test && (
                <p role="status" className={cx('mt-1.5 text-[12.5px] font-medium', test.ok ? 'text-[#166534]' : 'text-[#b91c1c]')}>
                  {test.ok ? 'Rappel de test envoyé.' : test.reason}
                </p>
              )}
              {notice && (
                <p role="status" className="mt-2 text-[12.5px] font-medium text-[#b91c1c]">
                  {notice}
                </p>
              )}
            </div>
          </div>
        </FieldGroup>

        <FieldGroup label="Sons" hint={draft.sounds ? 'Activés' : 'Coupés'}>
          <div className="border-2 border-[#10201f]/15 bg-[#fff8e6] p-3">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-ink">Le son de l’app</p>
                <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-soft">Des sons courts de jeu 8 bits.</p>
                <Why>
                  Un bloc, une carte, une bonne ou une mauvaise piste, le coffre, un premier pas et le défi. Rien ne sonne si l’onglet est en veille.
                </Why>
              </div>
              <Switch on={draft.sounds} label="Sons de l’app" onToggle={() => setDraft((d) => ({ ...d, sounds: !d.sounds }))} />
            </div>
          </div>
        </FieldGroup>
      </div>
    </Dialog>
  )
}
