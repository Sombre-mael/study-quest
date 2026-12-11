import type { DefiCase } from '../defi'

// The body's case: a pain that keeps coming back at the same place. The week
// teaches the same thing as the others, in the body's own words: read the
// trace, act on the cause, prove it over several sessions, and come back
// without reopening the problem.
export const CORPS_CASE: DefiCase = {
  id: 'corps',
  title: 'La gêne qui revient',
  hook: 'La même gêne, au même endroit, à chaque séance. Tu dois trouver d’où elle vient avant qu’elle ne décide pour toi.',
  where: 'le parcours du parc',
  focus: 'la séance de 18 h',
  days: [
    {
      day: 1,
      title: 'Repérer',
      card: {
        scene:
          'Trois séances de suite, la même gêne au même endroit du genou. Elle part avec un antidouleur, puis elle revient.',
        question: 'Tu fais quoi ce soir ?',
        choices: [
          {
            id: 'pill',
            label: 'Je prends un antidouleur et je fais la séance prévue.',
            ok: false,
            verdict: 'Le produit efface le signal, pas la cause. La gêne reviendra, un peu plus tôt.',
          },
          {
            id: 'note',
            label: 'Je note l’heure, la durée et l’endroit, et je coupe la séance.',
            ok: true,
            verdict:
              'Tu as une trace datée. Sans elle, tu ne peux pas savoir si la gêne empire ou si elle passe.',
          },
        ],
      },
      alt: {
        scene:
          'Ton carnet : mardi 18 h 20, gêne 3 sur 10, après 25 minutes. Jeudi 18 h 25, gêne 5 sur 10, après 18 minutes.',
        question: 'Qu’est-ce que ces deux lignes disent ?',
        choices: [
          {
            id: 'nothing',
            label: 'Rien : deux séances ne font pas une tendance.',
            ok: false,
            verdict: 'Deux mesures suffisent déjà : la gêne arrive plus tôt et plus fort.',
          },
          {
            id: 'trend',
            label: 'La gêne arrive plus tôt et plus fort d’une séance à l’autre.',
            ok: true,
            verdict: 'C’est une tendance, et elle est lisible. Deux lignes valent mieux qu’un souvenir.',
          },
        ],
      },
      hint: 'Ce qui compte n’est pas la gêne du jour, mais ce qu’elle fait d’une séance à l’autre.',
      gained: 'Tu sais lire une gêne sur plusieurs séances au lieu de la subir une fois.',
    },
    {
      day: 2,
      title: 'Choisir où agir',
      card: {
        scene:
          'La gêne arrive parce que la charge monte plus vite que la récupération. Trois leviers existent : la tête, la séance, la semaine.',
        question: 'Sur quoi tu agis en premier ?',
        choices: [
          {
            id: 'head',
            label: 'Sur la tête : je me motive à tenir le programme.',
            ok: false,
            verdict: 'La volonté ne répare pas un tendon. Elle ajoute de la fatigue à la fatigue.',
          },
          {
            id: 'week',
            label: 'Sur la semaine : une séance en moins, la suivante allégée.',
            ok: true,
            verdict:
              'La charge totale est le levier qui change la cause. Une séance en moins se voit sur la gêne en quelques jours.',
          },
        ],
      },
      alt: {
        scene:
          'Deux semaines identiques, sauf une chose : 3 séances, puis 2 séances. Même intensité, même parcours.',
        question: 'Que compares-tu entre les deux semaines ?',
        choices: [
          {
            id: 'mood',
            label: 'Le moral des deux semaines.',
            ok: false,
            verdict: 'Le moral bouge pour cent raisons. Il ne dit rien de la charge qui a changé.',
          },
          {
            id: 'same',
            label: 'La gêne, à intensité égale.',
            ok: true,
            verdict: 'Une seule chose change : le volume. Si la gêne baisse, c’est bien la charge.',
          },
        ],
      },
      hint: 'Choisis le levier qui change la cause, pas celui qui change l’humeur.',
      gained: 'Tu sais où agir : sur la charge de la semaine, pas sur ta motivation.',
    },
    {
      day: 3,
      title: 'Nommer',
      card: {
        scene:
          'À la salle, quelqu’un dit : « c’est ton genou qui lâche ». Toi, tu as vu la gêne arriver plus tôt à chaque séance.',
        question: 'Comment tu nommes le problème ?',
        choices: [
          {
            id: 'fragile',
            label: 'Un genou fragile.',
            ok: false,
            verdict: 'Un nom qui accuse le corps ferme les pistes. Celui qui nomme la charge les ouvre.',
          },
          {
            id: 'load',
            label: 'Une charge qui monte plus vite que la récupération.',
            ok: true,
            verdict: 'Ce nom dit quoi faire demain : baisser le volume de la semaine.',
          },
        ],
      },
      alt: {
        scene: 'Tu écris le titre de ta ligne de carnet en une phrase, pour toi dans deux semaines.',
        question: 'Lequel te dira quoi faire ?',
        choices: [
          {
            id: 'knee',
            label: '« Genou fragile. »',
            ok: false,
            verdict: 'Dans deux semaines, ce titre ne te dit rien à faire. Il te dit juste d’avoir peur.',
          },
          {
            id: 'sooner',
            label: '« La gêne arrive plus tôt : baisser le volume cette semaine. »',
            ok: true,
            verdict: 'Le titre porte le constat et l’action. C’est ça, un problème bien nommé.',
          },
        ],
      },
      hint: 'Un nom utile dit la cause et laisse une action derrière lui.',
      gained: 'Tu nommes le problème par sa cause, pas par l’organe qui fait mal.',
    },
    {
      day: 4,
      title: 'Prouver',
      card: {
        scene: 'Tu as allégé la semaine. Avant de reprendre, tu veux savoir si ça marche vraiment.',
        question: 'Quelle preuve tu cherches ?',
        choices: [
          {
            id: 'one',
            label: 'Une séance sans gêne, et je reprends tout.',
            ok: false,
            verdict: 'Une bonne séance ne prouve rien. C’est la suite qui parle, ou elle ne dit rien.',
          },
          {
            id: 'three',
            label: 'Trois séances notées, même heure, même parcours, gêne stable ou en baisse.',
            ok: true,
            verdict: 'Trois séances comparables font une preuve. Une seule fait une impression.',
          },
        ],
      },
      alt: {
        scene: 'Carnet : gêne 3 sur 10 après 25 minutes, puis 2 sur 10 après 30 minutes, puis rien.',
        question: 'Qu’est-ce que tu en fais ?',
        choices: [
          {
            id: 'back',
            label: 'Je remets le programme complet dès demain.',
            ok: false,
            verdict: 'Tu confonds « ça va mieux » et « c’est réparé ». La montée doit rester progressive.',
          },
          {
            id: 'keep',
            label: 'Je garde le volume allégé une semaine de plus.',
            ok: true,
            verdict: 'La preuve est encore jeune. Une semaine de plus la rend solide, à peu de frais.',
          },
        ],
      },
      hint: 'Une preuve, c’est plusieurs séances comparables, pas une séance réussie.',
      gained: 'Tu sais reconnaître une preuve qui tient sur plusieurs séances.',
    },
    {
      day: 5,
      title: 'Réparer sans casser',
      card: {
        scene: 'La gêne a disparu. Le programme complet est là, prêt à reprendre d’un coup.',
        question: 'Comment tu reprends ?',
        choices: [
          {
            id: 'all',
            label: 'Je reprends le programme d’avant : la gêne est partie.',
            ok: false,
            verdict: 'Le même programme a produit la même gêne. Rien n’a changé, sauf le repos.',
          },
          {
            id: 'step',
            label: 'Je remonte par paliers, et je note chaque séance.',
            ok: true,
            verdict: 'La remontée progressive laisse le temps de voir revenir la gêne avant qu’elle s’installe.',
          },
        ],
      },
      alt: {
        scene:
          'Semaine 1 : 2 séances. Semaine 2 : 2 séances plus longues. Semaine 3 : 3 séances. Aucune gêne notée.',
        question: 'Où est la preuve que la reprise tient ?',
        choices: [
          {
            id: 'none',
            label: 'Nulle part : c’est juste le calendrier.',
            ok: false,
            verdict: 'Le calendrier seul ne dit rien. Ici, chaque palier est noté, donc la preuve existe.',
          },
          {
            id: 'paliers',
            label: 'Dans les paliers notés : chaque marche a tenu avant la suivante.',
            ok: true,
            verdict: 'La reprise est prouvée marche par marche, pas devinée.',
          },
        ],
      },
      hint: 'Reprendre d’un coup, c’est refaire l’expérience qui a fait mal.',
      gained: 'Tu sais reprendre sans rouvrir le problème.',
    },
    {
      day: 6,
      title: 'Suivre le cas voisin',
      card: {
        scene:
          'Même corps, autre porte : le sommeil. Deux nuits courtes, et la gêne revient au même endroit.',
        question: 'Que vérifies-tu en premier ?',
        choices: [
          {
            id: 'notes',
            label: 'Que les nuits et les séances sont notées dans le même carnet, sur les mêmes lignes.',
            ok: true,
            verdict: 'Séparées, les deux séries ne se parlent pas. Ensemble, la cause devient visible.',
          },
          {
            id: 'water',
            label: 'Que je bois plus d’eau.',
            ok: false,
            verdict: 'Boire plus ne répare pas une nuit de cinq heures. La cause reste entière.',
          },
        ],
      },
      alt: {
        scene: 'Carnet : 5 h de sommeil, gêne 4 sur 10 à la séance suivante. 8 h de sommeil, aucune gêne.',
        question: 'Qu’est-ce qui manque encore ?',
        choices: [
          {
            id: 'link',
            label: 'Relier la nuit et la séance sur la même ligne, chaque jour.',
            ok: true,
            verdict: 'Le lien écrit vaut mieux que le lien supposé. Il tient quand tu ne te souviens plus.',
          },
          {
            id: 'nothing',
            label: 'Rien : le sommeil n’a pas de rapport avec le genou.',
            ok: false,
            verdict: 'Le carnet dit le contraire. Deux nuits courtes, deux gênes : ce n’est pas une coïncidence.',
          },
        ],
      },
      hint: 'La gêne revient par une autre porte. Est-elle notée sur la même ligne ?',
      gained: 'Tu regardes la semaine entière : séances, nuits, gêne.',
    },
    {
      day: 7,
      title: 'Sans indice',
      card: {
        scene:
          'Nouvelle gêne, autre endroit, et un match demain. Aucun indice, personne à qui demander. Tu dois décider seul, et le noter.',
        question: '',
        choices: [],
      },
      alt: {
        scene: 'Une gêne nouvelle apparaît la veille d’une échéance que tu ne veux pas manquer.',
        question: 'Que dois-tu décider ?',
        choices: [],
      },
      hint: 'Ce qui a marché la première fois : noter, baisser la charge, prouver sur plusieurs jours.',
      gained: 'Tu viens de traiter une gêne que je ne t’ai pas montrée. C’est ça, la preuve.',
      proof: {
        prompt:
          'Écris, dans l’ordre, ce que tu fais. Trois lignes suffisent : ce que tu notes, ce que tu changes, ce qui te fera reprendre.',
        model:
          '1. Je note l’heure, la durée et l’intensité, et je compare à la séance d’avant. 2. Je baisse la charge de la semaine et je garde le sommeil noté sur les mêmes lignes. 3. Je reprends par paliers quand trois séances comparables sont notées sans gêne qui monte.',
      },
    },
  ],
}
