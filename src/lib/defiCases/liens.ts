import type { DefiCase } from '../defi'

// The links' case: answering instead of listening. The week teaches the same
// gesture: watch the moment the other person closes, act at the one gesture
// that keeps them open, and prove it face to face.
export const LIENS_CASE: DefiCase = {
  id: 'liens',
  title: 'Écouter avant de répondre',
  hook: 'À chaque fois, la conversation tourne court. Tu prépares ta réponse pendant que l’autre parle. La semaine cherche le moment où ça se joue.',
  where: 'la cuisine de ma sœur',
  focus: 'la phrase que je retiens',
  days: [
    {
      day: 1,
      title: 'Repérer',
      card: {
        scene: 'Elle raconte sa journée. Pendant qu’elle parle, tu prépares déjà ce que tu vas répondre.',
        question: 'Qu’est-ce que ça change ?',
        choices: [
          {
            id: 'nothing',
            label: 'Rien, tant que ma réponse est juste.',
            ok: false,
            verdict: 'Préparer sa réponse occupe la place de l’écoute. Tu réponds à ta version, pas à la sienne.',
          },
          {
            id: 'miss',
            label: 'Tu entends des mots, pas ce qu’elle dit.',
            ok: true,
            verdict: 'C’est ça le vrai coût : la réponse est prête, mais elle ne répond à rien.',
          },
        ],
      },
      alt: {
        scene: 'Tu peux répéter ses trois derniers mots. Tu ne peux pas dire ce qu’elle voulait.',
        question: 'Que prouve ce test ?',
        choices: [
          {
            id: 'listened',
            label: 'Que tu as bien écouté : tu as retenu les mots.',
            ok: false,
            verdict: 'Les mots ne sont pas le message. Les retenir sans comprendre, c’est de l’enregistrement.',
          },
          {
            id: 'recorded',
            label: 'Que tu as enregistré sans comprendre.',
            ok: true,
            verdict: 'Répéter les mots est facile. Dire ce qu’elle veut demande d’écouter jusqu’au bout.',
          },
        ],
      },
      hint: 'Écouter, ce n’est pas retenir les mots. C’est savoir ce que l’autre veut.',
      gained: 'Tu sais reconnaître le moment où tu décroches pour préparer ta réponse.',
    },
    {
      day: 2,
      title: 'Choisir où agir',
      card: {
        scene: 'Deux gestes possibles : te taire plus longtemps, ou reformuler avant de répondre.',
        question: 'Lequel tu entraînes ?',
        choices: [
          {
            id: 'silent',
            label: 'Me taire et attendre mon tour.',
            ok: false,
            verdict: 'Se taire sans reformuler laisse le malentendu intact. Tu écoutes peut-être, mais rien ne le montre.',
          },
          {
            id: 'rephrase',
            label: 'Reformuler : « si je comprends, tu… ».',
            ok: true,
            verdict: 'La reformulation fait les deux : elle t’oblige à écouter et elle donne à l’autre le droit de corriger.',
          },
        ],
      },
      alt: {
        scene: 'Deux réponses au même récit : « oui mais moi aussi… » et « donc ce qui t’a blessée, c’est que je sois parti sans prévenir ? ».',
        question: 'Laquelle ouvre la suite ?',
        choices: [
          {
            id: 'me',
            label: 'La première : elle montre que je vis la même chose.',
            ok: false,
            verdict: 'Elle ramène le récit à toi. L’autre doit encore porter sa phrase seule.',
          },
          {
            id: 'you',
            label: 'La seconde : elle vérifie ce que l’autre a voulu dire.',
            ok: true,
            verdict: 'Elle donne une chance de corriger. C’est exactement ce que l’écoute doit produire.',
          },
        ],
      },
      hint: 'Choisis le geste qui oblige à écouter et laisse l’autre corriger.',
      gained: 'Tu sais quel geste garde la conversation ouverte : reformuler avant de répondre.',
    },
    {
      day: 3,
      title: 'Nommer',
      card: {
        scene: 'Après coup, tu te dis : « je suis trop direct ». Mais tu as surtout répondu à une phrase qu’elle n’avait pas dite.',
        question: 'Comment tu nommes le problème ?',
        choices: [
          {
            id: 'direct',
            label: 'Je suis trop direct.',
            ok: false,
            verdict: 'Être direct n’empêche pas d’écouter. Ce nom accuse ton caractère et laisse le geste intact.',
          },
          {
            id: 'answer',
            label: 'J’écoute pour répondre au lieu d’écouter pour comprendre.',
            ok: true,
            verdict: 'Ce nom dit le geste à changer : le moment où tu prépares ta réponse.',
          },
        ],
      },
      alt: {
        scene: 'Deux titres pour la même soirée, écrits le lendemain.',
        question: 'Lequel t’aide la prochaine fois ?',
        choices: [
          {
            id: 'character',
            label: '« Je suis un mauvais frère. »',
            ok: false,
            verdict: 'Un jugement sur la personne ne donne aucun geste pour ce soir.',
          },
          {
            id: 'gesture',
            label: '« J’ai répondu avant d’avoir compris : reformuler d’abord. »',
            ok: true,
            verdict: 'Le constat et le geste tiennent dans la même ligne.',
          },
        ],
      },
      hint: 'Un nom utile désigne le moment où ça se joue, pas ta personnalité.',
      gained: 'Tu nommes le vrai problème : écouter pour répondre.',
    },
    {
      day: 4,
      title: 'Prouver',
      card: {
        scene: 'Tu as reformulé deux fois. Tu veux savoir si tu écoutes vraiment, ou si tu joues le rôle.',
        question: 'Quelle preuve tu cherches ?',
        choices: [
          {
            id: 'calm',
            label: 'Elle ne s’est pas fâchée.',
            ok: false,
            verdict: 'Le silence peut aussi vouloir dire qu’elle a renoncé. Ce n’est pas une preuve d’écoute.',
          },
          {
            id: 'correct',
            label: 'Elle t’a corrigé au moins une fois : « non, ce n’est pas ça ».',
            ok: true,
            verdict: 'Une correction prouve qu’elle t’écoute aussi, et que ta reformulation était assez ouverte pour être reprise.',
          },
        ],
      },
      alt: {
        scene: 'Trois reformulations dans la soirée. Deux étaient justes, une était fausse, et elle l’a dit.',
        question: 'Qu’est-ce que tu en fais ?',
        choices: [
          {
            id: 'fail',
            label: 'Je retiens l’échec : une sur trois.',
            ok: false,
            verdict: 'La fausse reformulation est la plus utile : elle a évité un malentendu que tu n’aurais pas vu.',
          },
          {
            id: 'keep',
            label: 'Je garde les trois, correction comprise.',
            ok: true,
            verdict: 'Trois essais et une correction, c’est une conversation qui a tenu, pas un sans-faute.',
          },
        ],
      },
      hint: 'Une preuve d’écoute, c’est une correction acceptée, pas un silence.',
      gained: 'Tu sais reconnaître une conversation qui a vraiment écouté.',
    },
    {
      day: 5,
      title: 'Réparer sans casser',
      card: {
        scene: 'Tu t’emballes et tu tranches : « de toute façon, tu fais toujours pareil ». Elle se ferme.',
        question: 'Que fais-tu dans la minute ?',
        choices: [
          {
            id: 'continue',
            label: 'Je continue : sur le fond, j’ai raison.',
            ok: false,
            verdict: 'Avoir raison sur le fond ne rouvre pas une conversation fermée. Le sujet attendra, pas la relation.',
          },
          {
            id: 'repair',
            label: 'Je m’arrête et je nomme : « je viens de trancher, je reprends ».',
            ok: true,
            verdict: 'Nommer la sortie de route rend le retour possible. C’est la réparation la plus courte.',
          },
        ],
      },
      alt: {
        scene: 'Tu as dit « tu fais toujours pareil ». Elle répond : « alors à quoi bon ».',
        question: 'Qu’est-ce qui vient de se passer ?',
        choices: [
          {
            id: 'closed',
            label: 'Le sujet est clos : elle est d’accord avec moi.',
            ok: false,
            verdict: '« À quoi bon » est une porte qui se ferme. Ce n’est pas un accord.',
          },
          {
            id: 'door',
            label: 'La conversation s’est fermée sur une généralisation.',
            ok: true,
            verdict: '« Toujours » ferme la porte : il n’y a plus rien à discuter, seulement à subir.',
          },
        ],
      },
      hint: 'Nommer tout haut que tu viens de trancher suffit souvent à rouvrir.',
      gained: 'Tu sais réparer une phrase qui a fermé la conversation.',
    },
    {
      day: 6,
      title: 'Suivre le cas voisin',
      card: {
        scene: 'Même geste, autre porte : un collègue, et le temps manque. Tu as deux minutes avant une réunion.',
        question: 'Que vérifies-tu en premier ?',
        choices: [
          {
            id: 'short',
            label: 'Que je reformule en une phrase, même pressé.',
            ok: true,
            verdict: 'Une phrase suffit. Le manque de temps change la longueur, pas le geste.',
          },
          {
            id: 'later',
            label: 'Que je garde la reformulation pour les proches.',
            ok: false,
            verdict: 'Le collègue se ferme de la même façon. Le geste ne dépend pas de qui parle.',
          },
        ],
      },
      alt: {
        scene: '« Je te redis ça demain » : la phrase la plus courte qui ferme une conversation.',
        question: 'Qu’est-ce qui manque dans cette phrase ?',
        choices: [
          {
            id: 'nothing',
            label: 'Rien : elle est honnête et polie.',
            ok: false,
            verdict: 'Polie, mais l’autre ne sait pas si tu as compris. Il devra tout répéter.',
          },
          {
            id: 'rephrase',
            label: 'Une reformulation en une phrase, avant de partir.',
            ok: true,
            verdict: 'Elle coûte huit secondes et évite de tout reprendre le lendemain.',
          },
        ],
      },
      hint: 'Le même geste tient en une phrase, même quand le temps manque.',
      gained: 'Tu appliques l’écoute hors de la maison, sous pression.',
    },
    {
      day: 7,
      title: 'Sans indice',
      card: {
        scene:
          'Un sujet tendu arrive sans prévenir, et l’autre se ferme en pleine phrase. Aucun indice. Tu dois répondre et le noter.',
        question: '',
        choices: [],
      },
      alt: {
        scene: 'Quelqu’un se ferme au milieu d’une phrase, devant toi, maintenant.',
        question: 'Que dois-tu décider ?',
        choices: [],
      },
      hint: 'Ce qui a marché la première fois : reformuler avant de répondre, et nommer si tu tranches.',
      gained: 'Tu viens de rouvrir une conversation que je ne t’ai pas préparée. C’est ça, la preuve.',
      proof: {
        prompt:
          'Écris, dans l’ordre, ce que tu fais. Trois lignes suffisent : ce que tu dis d’abord, ce que tu fais si l’autre se ferme, et ce qui te dira que ça a marché.',
        model:
          '1. Je reformule ce que j’ai compris avant de répondre, et j’accepte d’être corrigé. 2. Si l’autre se ferme, je m’arrête et je nomme : « je viens de trancher, je reprends ». 3. La preuve, c’est une correction acceptée et une phrase de plus de sa part, pas un silence.',
      },
    },
  ],
}
