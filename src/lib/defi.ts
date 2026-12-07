import { isISODate, type ISODate } from './dates'
import { uid } from './format'

// The signature mechanic: seven days, one scene and two choices a day, and a
// proof on the last day that you can do the thing without being guided.
//
// It is deliberately small: no feed, no algorithm, no streak deciding mastery.
// A passed card offers one other format, then a guided version, then stops —
// three cards at most. The week's progress is stored in the save, so coming
// back never means starting over.
//
// The scene is the player's: they name the place and the one thing that cannot
// exist twice, and every card is written around it. The mechanism stays the
// same — a check and a write that are not one gesture — because that is what
// the week teaches; only the scenery is theirs.

export type DefiChoice = {
  id: string
  label: string
  /** The right answer on this card. A wrong one explains itself, never scolds. */
  ok: boolean
  /** What happens immediately after the choice: the consequence. */
  verdict: string
}

export type DefiCard = {
  scene: string
  question: string
  choices: DefiChoice[]
}

export type DefiDay = {
  day: number
  title: string
  card: DefiCard
  /** The other format shown when the first card is passed. */
  alt: DefiCard
  /** Shown on the third card, the guided one. */
  hint: string
  /** What is now true, once the day is solved. */
  gained: string
  /** Day seven: a written answer instead of a choice. */
  proof?: { prompt: string; model: string }
}

/**
 * The scenery the player brings: where it happens, and the one thing that
 * cannot be given twice. `where` is shown as a label; `thing` is written into
 * the scenes as a definite noun phrase, so it must read as one.
 */
export type DefiExample = { where: string; thing: string }

export const DEFI_ID = 'derniere-place'
export const DEFI_DAYS = 7
/** A passed card moves to the next format; there is never a fourth. */
export const DEFI_CARD_LIMIT = 3
export const DEFI_TITLE = 'La même place, deux fois'

export const DEFI_DEFAULT_EXAMPLE: DefiExample = {
  where: 'le club de grimpe',
  thing: 'la dernière place du cours de 18 h',
}

/** Three ready-made scenes, to start without writing a word. */
export const DEFI_EXAMPLES: DefiExample[] = [
  DEFI_DEFAULT_EXAMPLE,
  { where: 'la boutique de vinyles', thing: 'le dernier exemplaire du tirage' },
  { where: 'le cabinet de kiné', thing: 'le dernier créneau du mardi' },
]

/** Trims a written example; anything too short is not an example yet. */
export function defiExample(raw: unknown): DefiExample | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<DefiExample>
  const where = typeof value.where === 'string' ? value.where.trim().replace(/\s+/g, ' ').slice(0, 60) : ''
  const thing = typeof value.thing === 'string' ? value.thing.trim().replace(/\s+/g, ' ').slice(0, 80) : ''
  if (where.length < 2 || thing.length < 3) return null
  return { where, thing }
}

/**
 * The seven scenes, written for one example. Nothing here is stored except the
 * example itself: changing it rewrites the week, it never rewrites progress.
 */
export function defiDays(example?: DefiExample | null): DefiDay[] {
  const { thing } = defiExample(example) ?? DEFI_DEFAULT_EXAMPLE

  return [
    {
      day: 1,
      title: 'Repérer le bug',
      card: {
        scene: `Vendredi 18 h 02. Deux personnes viennent d’obtenir ${thing} en même temps. Les deux ont reçu une confirmation.`,
        question: 'Tu ouvres le code. Par où tu commences ?',
        choices: [
          {
            id: 'ui',
            label: 'Par la page de réservation : le bouton doit s’afficher grisé plus vite.',
            ok: false,
            verdict:
              'Le bouton ne peut pas savoir ce que fait un autre onglet. Tu ajoutes de la latence, pas une cause en moins.',
          },
          {
            id: 'route',
            label: 'Par la route serveur : le moment où elle vérifie que c’est libre, puis l’écrit.',
            ok: true,
            verdict:
              'Deux requêtes lisent « c’est libre » avant que l’une des deux n’écrive. L’accord est donné deux fois entre la lecture et l’écriture.',
          },
        ],
      },
      alt: {
        scene:
          'Deux requêtes arrivent à 18:02:07.412 et 18:02:07.418. Toutes les deux lisent restantes = 1. Toutes les deux écrivent 0.',
        question: 'Qu’est-ce que cette trace prouve ?',
        choices: [
          {
            id: 'slow',
            label: 'Que la base de données est trop lente.',
            ok: false,
            verdict:
              'Une base plus rapide rend la course plus rare, pas impossible. Le problème est l’ordre des gestes, pas la vitesse.',
          },
          {
            id: 'both',
            label: 'Que les deux ont décidé avant que l’autre n’écrive.',
            ok: true,
            verdict:
              'C’est exactement la course : lire, décider, écrire. Rien entre les deux ne les empêche de gagner tous les deux.',
          },
        ],
      },
      hint: 'Regarde l’ordre : lire, décider, écrire. Deux lectures peuvent-elles voir la même chose libre ?',
      gained: 'Tu as trouvé la course : la vérification et l’écriture ne sont pas un seul geste.',
    },
    {
      day: 2,
      title: 'Choisir où corriger',
      card: {
        scene: `Tu sais maintenant que deux requêtes peuvent lire ${thing} comme encore libre. Il faut un endroit qui les empêche de gagner toutes les deux.`,
        question: 'Où poses-tu la correction ?',
        choices: [
          {
            id: 'client',
            label: 'Côté interface : désactiver le bouton dès le clic.',
            ok: false,
            verdict:
              'Ça aide un humain, pas deux onglets, deux téléphones ou un script. La règle doit vivre là où tout le monde passe.',
          },
          {
            id: 'db',
            label: 'Côté base : une contrainte qui refuse la deuxième écriture.',
            ok: true,
            verdict:
              'La base est le seul endroit que les deux requêtes traversent. Une contrainte UNIQUE sur la ligne concernée transforme la course en refus propre.',
          },
        ],
      },
      alt: {
        scene:
          'Ta requête : UPDATE places SET restantes = restantes - 1 WHERE id = 12 AND restantes > 0. La première requête modifie 1 ligne. La seconde en modifie 0.',
        question: 'Où la décision a-t-elle été prise ?',
        choices: [
          {
            id: 'browser',
            label: 'Dans le navigateur, avant l’envoi.',
            ok: false,
            verdict: 'Le navigateur ne voit rien des autres clients. Ici, c’est la condition de l’écriture qui tranche.',
          },
          {
            id: 'atomic',
            label: 'Dans la condition de l’écriture, en un seul geste.',
            ok: true,
            verdict:
              'Vérifier et écrire ne font plus qu’un. La base sérialise les deux requêtes et une seule modifie la ligne.',
          },
        ],
      },
      hint: 'Une seule requête doit pouvoir modifier la ligne. Où peux-tu l’exiger, pour tous les clients à la fois ?',
      gained: 'Tu sais que la correction doit vivre là où les deux requêtes se rencontrent : l’écriture.',
    },
    {
      day: 3,
      title: 'Nommer le problème',
      card: {
        scene:
          'En revue, quelqu’un dit : « c’est un problème de cache ». Toi, tu as vu deux lectures simultanées de la même valeur, puis deux écritures.',
        question: 'Quel nom tu donnes au problème ?',
        choices: [
          {
            id: 'race',
            label: 'Une race condition : deux processus avancent sans se voir.',
            ok: true,
            verdict:
              'Le résultat dépend de l’ordre des accès, et l’ordre n’est pas garanti. Nommer juste évite de corriger au mauvais endroit.',
          },
          {
            id: 'memory',
            label: 'Une fuite mémoire : quelque chose n’est jamais libéré.',
            ok: false,
            verdict:
              'Rien ne fuit ici : deux décisions se prennent en même temps. Un mauvais nom envoie le correctif ailleurs.',
          },
        ],
      },
      alt: {
        scene: 'Tu dois écrire le titre du ticket en une ligne, pour quelqu’un qui n’a pas lu le code.',
        question: 'Lequel décrit le mieux ce que tu as vu ?',
        choices: [
          {
            id: 'atomic-ticket',
            label: '« Réserver : vérifier puis écrire n’est pas atomique. »',
            ok: true,
            verdict:
              'En une ligne, le symptôme et la cause sont là. Celui qui ouvre le ticket sait où regarder.',
          },
          {
            id: 'slow-ticket',
            label: '« Réserver : l’interface est lente. »',
            ok: false,
            verdict:
              'Personne ne peut agir là-dessus, et le bug reste entier. Un titre doit nommer la cause, pas l’impression.',
          },
        ],
      },
      hint: 'Deux choses qui ne se voient pas et qui décident en même temps : quel nom porte ça ?',
      gained: 'Tu peux nommer la course et l’expliquer à quelqu’un qui n’a pas lu le code.',
    },
    {
      day: 4,
      title: 'Prouver sur la donnée',
      card: {
        scene:
          'Le correctif est écrit. Avant de le livrer, tu veux une preuve que la base refuse vraiment la deuxième écriture.',
        question: 'Quelle vérification tu fais ?',
        choices: [
          {
            id: 'click',
            label: 'Cliquer deux fois très vite sur le bouton.',
            ok: false,
            verdict:
              'Tu ne sauras pas si c’est le bouton ou la base qui t’a sauvé. Un test doit attaquer la règle, pas l’interface.',
          },
          {
            id: 'sql',
            label: 'Deux écritures simultanées sur la même ligne, et regarder laquelle échoue.',
            ok: true,
            verdict:
              'La deuxième doit recevoir une erreur de contrainte, pas un succès silencieux. C’est ça, la preuve : la règle tient sur la donnée.',
          },
        ],
      },
      alt: {
        scene:
          'Ton test insère deux fois la ligne 12. La première insertion passe, la seconde renvoie l’erreur 23505 (violation d’unicité).',
        question: 'Que fais-tu de ce résultat ?',
        choices: [
          {
            id: 'keep',
            label: 'Je le garde comme test de non-régression.',
            ok: true,
            verdict:
              'La preuve est reproductible. Si quelqu’un retire la contrainte un jour, ce test le dira avant la production.',
          },
          {
            id: 'retry',
            label: 'Je réessaie jusqu’à ce que la seconde passe aussi.',
            ok: false,
            verdict: 'La seconde ne doit jamais passer. Réessayer, c’est souhaiter que le bug revienne.',
          },
        ],
      },
      hint: 'Le navigateur peut mentir. La base, non. Par où passes-tu pour être sûr ?',
      gained: 'Tu sais prouver un correctif sur la donnée, pas seulement à l’écran.',
    },
    {
      day: 5,
      title: 'Réparer sans casser',
      card: {
        scene:
          'La contrainte fait maintenant remonter une erreur 500. La personne lit « une erreur est survenue » alors qu’il n’y avait plus rien à donner.',
        question: 'Que fais-tu de cette erreur ?',
        choices: [
          {
            id: 'conflict',
            label: 'J’en fais une réponse claire : « ce n’est plus disponible ».',
            ok: true,
            verdict:
              'Une contrainte qui gagne est une bonne nouvelle : la demande est refusée proprement, et la personne sait pourquoi.',
          },
          {
            id: 'loop',
            label: 'Je l’attrape et je réessaie jusqu’à ce que ça passe.',
            ok: false,
            verdict:
              'Réessayer sur quelque chose de déjà pris tourne en boucle. On ne réessaie pas un refus définitif.',
          },
        ],
      },
      alt: {
        scene:
          'Deux clients cliquent en même temps. L’un reçoit 201 Created, l’autre 409 Conflict avec le message « plus disponible ».',
        question: 'Quel est ton verdict ?',
        choices: [
          {
            id: 'wanted',
            label: 'C’est le comportement voulu : une seule chose accordée, deux réponses honnêtes.',
            ok: true,
            verdict:
              'Le 409 n’est pas une panne, c’est une règle qui a tenu. Le client peut proposer autre chose.',
          },
          {
            id: 'both200',
            label: 'Il faut renvoyer 200 aux deux pour éviter les plaintes.',
            ok: false,
            verdict:
              'Un 200 aux deux, c’est le bug d’origine avec de meilleures manières. La deuxième personne n’a rien.',
          },
        ],
      },
      hint: 'Une chose déjà prise n’est pas une panne. Comment le dire sans mentir au client ?',
      gained: 'Tu sais rendre un refus lisible au lieu d’une erreur serveur.',
    },
    {
      day: 6,
      title: 'Suivre le cas voisin',
      card: {
        scene: `Même API, autre route : une annulation remet ${thing} en jeu, puis deux personnes se jettent dessus dans la même seconde. Ton correctif d’hier ne couvre peut-être pas ce chemin.`,
        question: 'Que vérifies-tu en premier ?',
        choices: [
          {
            id: 'same-rule',
            label: 'Que l’annulation et la nouvelle réservation passent par la même règle d’écriture.',
            ok: true,
            verdict:
              'Si l’annulation écrit restantes + 1 sans condition, la course revient par la porte de derrière.',
          },
          {
            id: 'confirm',
            label: 'Que le bouton d’annulation demande une confirmation.',
            ok: false,
            verdict:
              'Une confirmation ralentit un humain, pas deux requêtes simultanées. Le chemin reste ouvert.',
          },
        ],
      },
      alt: {
        scene: 'Le code d’annulation : UPDATE places SET restantes = restantes + 1 WHERE id = 12. Aucune borne n’est vérifiée.',
        question: 'Qu’est-ce qui manque ?',
        choices: [
          {
            id: 'bound',
            label: 'Une borne : cette écriture peut dépasser ce qui existe vraiment.',
            ok: true,
            verdict:
              'Une chose rendue deux fois crée un doublon fantôme. La règle doit tenir dans les deux sens.',
          },
          {
            id: 'nothing',
            label: 'Rien : +1 est toujours sûr après une annulation.',
            ok: false,
            verdict:
              'Deux annulations pour une même réservation, et il y a plus de choses disponibles qu’il n’en existait.',
          },
        ],
      },
      hint: 'La chose revient par une autre porte. La règle y est-elle écrite aussi ?',
      gained: 'Tu penses en chemin complet : réserver, annuler, reprendre, sans rouvrir la course.',
    },
    {
      day: 7,
      title: 'Sans indice',
      card: {
        scene: `Nouveau cas, aucun indice. Une personne annule, puis deux autres se jettent sur ${thing} au même instant. Ton serveur doit dire oui une seule fois, et refuser proprement l’autre.`,
        question: '',
        choices: [],
      },
      alt: {
        scene: `${thing} redevient disponible, deux requêtes arrivent au même instant, une seule doit passer.`,
        question: 'Que doit-il se passer ?',
        choices: [],
      },
      hint: 'Où vérifies-tu, où écris-tu, et que renvoies-tu au second ?',
      gained: 'Tu viens de résoudre un cas que je ne t’ai pas montré. C’est ça, la preuve.',
      proof: {
        prompt:
          'Écris, dans l’ordre, ce que fait ton serveur. Trois lignes suffisent : où il vérifie, où il écrit, ce qu’il renvoie au second.',
        model:
          '1. La réservation part en une seule écriture conditionnelle (UPDATE … WHERE restantes > 0, ou INSERT sous contrainte UNIQUE). 2. La base accepte une ligne, refuse l’autre. 3. Le serveur renvoie 201 au premier et 409 « plus disponible » au second, sans réessayer.',
      },
    },
  ]
}

/** Everything the week needs for one example: its title, its hook, its scenes. */
export function defiPlan(example?: DefiExample | null) {
  const picked = defiExample(example) ?? DEFI_DEFAULT_EXAMPLE
  return {
    title: DEFI_TITLE,
    example: picked,
    hook: `Deux personnes obtiennent ${picked.thing} en même temps. Toutes les deux ont reçu une confirmation.`,
    days: defiDays(picked),
  }
}

/** One solved day: the trace of the choice, or the written proof. */
export type DefiRecord = {
  day: number
  date: ISODate
  choiceId: string | null
  answer: string | null
}

export type DefiRun = {
  id: string
  startedAt: ISODate
  /** The scene the player writes, kept so the week reads the same tomorrow. */
  example: DefiExample
  days: DefiRecord[]
}

/** Opens the week on a chosen example; nothing is counted until a day is solved. */
export function startDefi(example: DefiExample, date: ISODate): DefiRun {
  return { id: uid(), startedAt: date, example, days: [] }
}

/** Another scenery for the same week: the solved days stay exactly where they are. */
export function setDefiExample(run: DefiRun, example: DefiExample): DefiRun {
  return { ...run, example }
}

export function defiRecord(run: DefiRun | null, day: number): DefiRecord | undefined {
  return run?.days.find((it) => it.day === day)
}

/** The first day not solved yet; 8 when the whole path is done. */
export function defiNext(run: DefiRun | null): number {
  for (let day = 1; day <= DEFI_DAYS; day++) if (!defiRecord(run, day)) return day
  return DEFI_DAYS + 1
}

export function defiSolved(run: DefiRun | null): number {
  return run ? run.days.length : 0
}

export function defiComplete(run: DefiRun | null): boolean {
  return defiSolved(run) >= DEFI_DAYS
}

/**
 * Writes a solved day. The run is created on the first answer, so opening the
 * page costs nothing; a day already solved is left as it is.
 */
export function solveDefiDay(
  run: DefiRun | null,
  day: number,
  input: { date: ISODate; choiceId?: string | null; answer?: string | null; example?: DefiExample | null },
): DefiRun {
  const base: DefiRun = run ?? startDefi(defiExample(input.example) ?? DEFI_DEFAULT_EXAMPLE, input.date)
  if (defiRecord(base, day)) return base
  const record: DefiRecord = {
    day,
    date: input.date,
    choiceId: input.choiceId ?? null,
    answer: (input.answer ?? '').trim() || null,
  }
  return { ...base, days: [...base.days, record].sort((a, b) => a.day - b.day) }
}

/** Reads a save, or an imported file; anything odd simply means "not started". */
export function normalizeDefi(raw: unknown): DefiRun | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<DefiRun>
  if (typeof value.id !== 'string' || !isISODate(typeof value.startedAt === 'string' ? value.startedAt : '')) return null
  const seen = new Set<number>()
  const days: DefiRecord[] = []
  for (const entry of Array.isArray(value.days) ? value.days : []) {
    if (!entry || typeof entry !== 'object') continue
    const it = entry as Partial<DefiRecord>
    if (typeof it.day !== 'number' || !Number.isInteger(it.day) || it.day < 1 || it.day > DEFI_DAYS) continue
    if (typeof it.date !== 'string' || !isISODate(it.date) || seen.has(it.day)) continue
    seen.add(it.day)
    days.push({
      day: it.day,
      date: it.date,
      choiceId: typeof it.choiceId === 'string' ? it.choiceId : null,
      answer: typeof it.answer === 'string' && it.answer.trim() ? it.answer.trim().slice(0, 600) : null,
    })
  }
  return {
    id: value.id,
    startedAt: value.startedAt as string,
    // Saves written before the example existed fall back to the club scene.
    example: defiExample(value.example) ?? DEFI_DEFAULT_EXAMPLE,
    days: days.sort((a, b) => a.day - b.day),
  }
}
