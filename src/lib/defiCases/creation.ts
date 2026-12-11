import type { DefiCase } from '../defi'

// The craft's case: a piece that never ends because every day adds something.
// The week teaches the same gesture: find the scope that grows, define "done",
// ship something tiny, and show it without apologising.
export const CREATION_CASE: DefiCase = {
  id: 'creation',
  title: 'Finir une chose',
  hook: 'La même pièce depuis trois semaines. Chaque jour ajoute un détail, rien n’est montré. La semaine cherche ce qui empêche de finir.',
  where: 'l’atelier',
  focus: 'la pièce commencée',
  days: [
    {
      day: 1,
      title: 'Repérer',
      card: {
        scene: 'Trois semaines sur la même pièce. Chaque jour, un détail de plus. Rien n’est encore montré.',
        question: 'Où est le problème ?',
        choices: [
          {
            id: 'talent',
            label: 'Au talent : il me manque un niveau.',
            ok: false,
            verdict: 'Le talent n’explique pas douze ajouts et zéro version montrée. Ce n’est pas une question de niveau.',
          },
          {
            id: 'scope',
            label: 'À la portée : elle grandit plus vite que le temps.',
            ok: true,
            verdict: 'Chaque ajout recule la fin. La pièce n’est pas en retard, c’est sa définition qui bouge.',
          },
        ],
      },
      alt: {
        scene: 'Ton carnet : 12 ajouts, 0 version montrée. Date de début : il y a 21 jours.',
        question: 'Que disent ces trois chiffres ensemble ?',
        choices: [
          {
            id: 'work',
            label: 'Que tu travailles beaucoup.',
            ok: false,
            verdict: 'Douze ajouts sans sortie, c’est du travail qui ne peut pas finir.',
          },
          {
            id: 'grow',
            label: 'Que la portée grandit à chaque séance.',
            ok: true,
            verdict: 'Douze ajouts, zéro montrée : le chemin s’allonge au lieu de se raccourcir.',
          },
        ],
      },
      hint: 'Ce n’est pas le temps qui manque, c’est la fin qui recule.',
      gained: 'Tu sais voir que la portée grandit, au lieu d’accuser ton niveau.',
    },
    {
      day: 2,
      title: 'Choisir où agir',
      card: {
        scene: 'Deux leviers : travailler plus vite, ou réduire ce que « fini » veut dire.',
        question: 'Lequel tu prends ?',
        choices: [
          {
            id: 'faster',
            label: 'Travailler le soir en plus.',
            ok: false,
            verdict: 'Plus d’heures sur une portée qui grandit ne rapproche pas de la fin. Ça ajoute de la fatigue.',
          },
          {
            id: 'define',
            label: 'Définir « fini » en trois lignes : ce qui doit exister, ce qui attendra.',
            ok: true,
            verdict: 'Une définition écrite arrête la portée. Ce qui attendra ne peut plus revenir par surprise.',
          },
        ],
      },
      alt: {
        scene: 'Deux versions du même projet. A : 14 idées, aucune fin écrite. B : 4 idées, une fin écrite en trois lignes.',
        question: 'Laquelle peut être livrée vendredi ?',
        choices: [
          {
            id: 'a',
            label: 'La A : elle est plus riche.',
            ok: false,
            verdict: 'Plus riche et sans fin. Le vendredi ne change rien à une portée ouverte.',
          },
          {
            id: 'b',
            label: 'La B : elle sait à quoi elle ressemble une fois finie.',
            ok: true,
            verdict: 'Une fin écrite rend la livraison possible. La richesse peut venir après.',
          },
        ],
      },
      hint: 'Choisis le levier qui ferme la portée, pas celui qui ajoute des heures.',
      gained: 'Tu sais réduire la portée au lieu d’allonger les journées.',
    },
    {
      day: 3,
      title: 'Nommer',
      card: {
        scene: 'Quelqu’un demande où en est le projet. Tu réponds : « presque ». C’est la troisième fois ce mois-ci.',
        question: 'Comment tu nommes le problème ?',
        choices: [
          {
            id: 'lazy',
            label: 'Je suis paresseux.',
            ok: false,
            verdict: 'Tu travailles tous les jours. Ce n’est pas de la paresse, c’est une portée qui ne se ferme pas.',
          },
          {
            id: 'scope',
            label: 'Une portée qui grandit plus vite que le temps disponible.',
            ok: true,
            verdict: 'Ce nom dit le geste : écrire la fin avant d’ajouter quoi que ce soit.',
          },
        ],
      },
      alt: {
        scene: 'Deux titres pour ton carnet, écrits avant la séance.',
        question: 'Lequel te dit quoi faire ?',
        choices: [
          {
            id: 'judge',
            label: '« Je n’arrive pas à finir. »',
            ok: false,
            verdict: 'Ce titre constate l’impuissance. Il ne dit pas ce qui grandit.',
          },
          {
            id: 'grow',
            label: '« Chaque ajout recule la fin : écrire la fin d’abord. »',
            ok: true,
            verdict: 'Le constat et l’action tiennent dans la même ligne.',
          },
        ],
      },
      hint: 'Un nom utile dit ce qui grandit, pas ce que tu vaux.',
      gained: 'Tu nommes la portée qui grandit, et tu sais quoi faire avant d’ajouter.',
    },
    {
      day: 4,
      title: 'Prouver',
      card: {
        scene: 'La fin est écrite. Avant de continuer, tu veux une preuve que tu peux vraiment livrer.',
        question: 'Quelle preuve tu cherches ?',
        choices: [
          {
            id: 'plan',
            label: 'Un plan plus détaillé, avec toutes les étapes.',
            ok: false,
            verdict: 'Un plan de plus ne prouve rien. Il ajoute encore une chose avant la sortie.',
          },
          {
            id: 'tiny',
            label: 'Une version minuscule, montrée à une personne aujourd’hui.',
            ok: true,
            verdict: 'Une chose montrée vaut mieux que dix idées. La preuve, c’est la sortie, pas le plan.',
          },
        ],
      },
      alt: {
        scene: 'Tu as montré trois lignes à une personne. Elle a répondu : « c’est tout ? ».',
        question: 'Qu’est-ce que tu en fais ?',
        choices: [
          {
            id: 'all',
            label: 'Je refais tout en plus grand avant de remontrer.',
            ok: false,
            verdict: '« C’est tout ? » est une réaction, pas un verdict. Refair tout maintenant, c’est rouvrir la portée.',
          },
          {
            id: 'note',
            label: 'Je note la réaction et je livre cette version-ci.',
            ok: true,
            verdict: 'La réaction est une information pour la suite. La version, elle, existe déjà.',
          },
        ],
      },
      hint: 'La preuve, c’est quelque chose de montré, pas quelque chose de prévu.',
      gained: 'Tu sais prouver que tu peux finir, en montrant une version minuscule.',
    },
    {
      day: 5,
      title: 'Réparer sans casser',
      card: {
        scene: 'Tu montres la version. On te fait une remarque juste, et l’envie de tout refaire arrive tout de suite.',
        question: 'Que fais-tu ?',
        choices: [
          {
            id: 'redo',
            label: 'Je refais tout avant de remontrer.',
            ok: false,
            verdict: 'Tout refaire remet la pièce dans l’atelier. La remarque attendait une version suivante, pas un abandon.',
          },
          {
            id: 'keep',
            label: 'Je note la remarque pour la version suivante et je garde celle-ci.',
            ok: true,
            verdict: 'La remarque est gardée, la sortie aussi. C’est comme ça qu’un projet avance.',
          },
        ],
      },
      alt: {
        scene: 'La remarque : « la fin est trop abrupte ». Tu es d’accord, et tu as déjà une idée pour tout changer.',
        question: 'Quelle est la plus petite réparation ?',
        choices: [
          {
            id: 'rewrite',
            label: 'Réécrire la fin entière, puis revoir le début.',
            ok: false,
            verdict: 'La fin entraîne le début : tu viens de rouvrir la pièce entière.',
          },
          {
            id: 'one',
            label: 'Changer une phrase de la fin, et remontrer.',
            ok: true,
            verdict: 'Une phrase suffit à tester la remarque. Le reste peut attendre la version suivante.',
          },
        ],
      },
      hint: 'La remarque attend la version suivante, pas un retour à l’atelier.',
      gained: 'Tu sais recevoir une remarque sans rouvrir la pièce entière.',
    },
    {
      day: 6,
      title: 'Suivre le cas voisin',
      card: {
        scene: 'Un nouveau projet commence, avec la même envie d’ajouter dès le premier jour.',
        question: 'Que vérifies-tu en premier ?',
        choices: [
          {
            id: 'rule',
            label: 'Que la définition de « fini » est écrite avant la première ligne.',
            ok: true,
            verdict: 'La règle est posée avant que la portée puisse grandir. C’est le même geste, à temps.',
          },
          {
            id: 'time',
            label: 'Que j’ai plus de temps cette fois.',
            ok: false,
            verdict: 'Plus de temps sur une portée ouverte donne juste une pièce plus longue.',
          },
        ],
      },
      alt: {
        scene: 'Deux départs : A commence par une idée. B commence par trois lignes de définition, puis une idée.',
        question: 'Lequel tient dans un mois ?',
        choices: [
          {
            id: 'a',
            label: 'La A : l’idée est plus libre.',
            ok: false,
            verdict: 'Libre et sans fin. Dans un mois, la A sera encore « presque » finie.',
          },
          {
            id: 'b',
            label: 'La B : sa fin est déjà écrite.',
            ok: true,
            verdict: 'La définition ne bride pas l’idée : elle lui donne un bord.',
          },
        ],
      },
      hint: 'La même règle s’applique au projet suivant, avant la première ligne.',
      gained: 'Tu poses la définition de « fini » avant de commencer.',
    },
    {
      day: 7,
      title: 'Sans indice',
      card: {
        scene:
          'Une commande arrive avec une date courte, et l’envie d’ajouter deux choses tout de suite. Aucun indice. Tu dois décider et le noter.',
        question: '',
        choices: [],
      },
      alt: {
        scene: 'Date courte, demande floue, et deux idées qui te plaisent plus que la commande.',
        question: 'Que dois-tu décider ?',
        choices: [],
      },
      hint: 'Ce qui a marché la première fois : écrire la fin, livrer le plus petit, garder le reste pour la suite.',
      gained: 'Tu viens de finir une chose que je ne t’ai pas commandée. C’est ça, la preuve.',
      proof: {
        prompt:
          'Écris, dans l’ordre, ce que tu fais. Trois lignes suffisent : ce que tu définis d’abord, ce que tu livres, et ce que tu gardes pour la suite.',
        model:
          '1. J’écris en trois lignes ce qui doit exister le jour de la livraison, et ce qui attendra. 2. Je livre la version la plus petite qui respecte cette définition, même imparfaite. 3. Je note les remarques et les idées écartées pour la version suivante, sans rouvrir celle-ci.',
      },
    },
  ],
}
