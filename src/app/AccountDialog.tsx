import { Cloud, CloudOff } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { Field, Input } from '../components/Field'
import type { PlannerSync, SyncMode } from '../lib/sync'

const when = (iso: string | null): string => {
  if (!iso) return 'pas encore'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'pas encore'
  const today = new Date()
  const sameDay = date.toDateString() === today.toDateString()
  const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(date)
  return sameDay ? time : `${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(date).replace('.', '')} ${time}`
}

/** The account screen: sign in, see the last save, keep or drop the server's copy. */
export function AccountDialog({ open, onClose, sync }: { open: boolean; onClose: () => void; sync: PlannerSync }) {
  const [mode, setMode] = useState<SyncMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setProblem('')
    setPassword('')
    setBusy(false)
  }, [open])

  const submit = async () => {
    if (busy) return
    setBusy(true)
    setProblem('')
    const error = await sync.signIn(mode, email.trim(), password)
    setBusy(false)
    if (error) setProblem(error)
  }

  const signedIn = sync.account !== null
  const conflict = sync.conflict

  const state =
    sync.status === 'saving'
      ? 'Enregistrement…'
      : sync.status === 'connecting'
        ? 'Connexion…'
        : sync.status === 'error'
          ? 'La dernière sauvegarde a échoué'
          : `Dernière sauvegarde : ${when(sync.lastSync)}`

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={signedIn ? 'Compte et synchronisation' : 'Retrouve ton planning partout'}
      description={
        signedIn
          ? 'Ton planning est copié sur ton compte. Chaque appareil connecté retrouve le même plan.'
          : 'C’est facultatif. Un compte garde ton planning hors de ce navigateur : un autre téléphone, ou un navigateur nettoyé. Sans compte, tout reste ici.'
      }
      footer={
        signedIn ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => void sync.signOut()}>
              Se déconnecter
            </Button>
            <Button variant="primary" onClick={() => void sync.saveNow()} disabled={sync.status === 'saving'}>
              Sauvegarder maintenant
            </Button>
          </div>
        ) : (
          <div className="flex justify-end">
            <Button variant="ghost" onClick={onClose}>
              Continuer sans compte
            </Button>
          </div>
        )
      }
    >
      {conflict ? (
        <div className="grid gap-3">
          <p className="border-2 border-[#10201f] bg-[#fff8e6] px-3 py-2 text-[13.5px] leading-[1.45]">
            Deux plannings existent : celui de cet appareil et celui du compte. Garde l’un des deux. L’autre sera remplacé.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void sync.keepLocal()}>
              Garder celui de cet appareil
            </Button>
            <Button variant="secondary" onClick={() => sync.takeRemote()}>
              Garder celui du compte
            </Button>
          </div>
        </div>
      ) : signedIn ? (
        <div className="grid gap-3 text-[14px]">
          <p className="flex items-center gap-2">
            <Cloud className="size-4 text-teal-700" aria-hidden />
            <span className="font-semibold">{sync.account?.email}</span>
          </p>
          <p className="flex items-center gap-2 text-ink-soft">
            {sync.status === 'error' ? <CloudOff className="size-4" aria-hidden /> : null}
            {state}
          </p>
          {sync.status === 'error' && sync.error && <p className="text-[13px] text-[#b91c1c]">{sync.error}</p>}
          <p className="text-[12.5px] leading-[1.45] text-ink-soft">
            Sans compte, ton planning reste dans ce navigateur. Avec un compte, il est aussi sur le serveur. Ton mot de passe protège l’accès : personne ne lit ton plan sans lui.
          </p>
        </div>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <Field label="Adresse e-mail">
            <Input
              type="email"
              value={email}
              data-autofocus
              autoComplete="email"
              placeholder="toi@exemple.fr"
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Mot de passe" hint={mode === 'register' ? '8 caractères minimum' : undefined}>
            <Input
              type="password"
              value={password}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </Field>
          {problem && <p className="text-[13px] text-[#b91c1c]">{problem}</p>}
          {sync.error && !problem && <p className="text-[13px] text-ink-soft">{sync.error}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Button variant="primary" type="submit" loading={busy || sync.status === 'connecting'}>
              {mode === 'register' ? 'Créer mon compte' : 'Se connecter'}
            </Button>
            <Button
              variant="link"
              type="button"
              onClick={() => {
                setMode(mode === 'register' ? 'login' : 'register')
                setProblem('')
              }}
            >
              {mode === 'register' ? 'J’ai déjà un compte' : 'Pas encore de compte ? En créer un'}
            </Button>
          </div>
          <p className="text-[12.5px] leading-[1.45] text-ink-soft">
            {mode === 'register'
              ? 'Choisis une adresse et un mot de passe. Ton planning de cet appareil sera le premier envoyé.'
              : 'Si le compte a déjà un planning, il remplace celui de cet appareil. Tu pourras choisir si les deux diffèrent.'}
          </p>
        </form>
      )}
    </Dialog>
  )
}
