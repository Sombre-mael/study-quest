import type { DefiCase } from '../defi'

// The mind's case: you understand the phrase and still cannot say it. The week
// teaches the same gesture as the others: find where the gap really is, work
// there, prove it out loud, and cross a mistake without breaking the sentence.
export const ESPRIT_CASE: DefiCase = {
  id: 'esprit',
  title: 'Comprendre ne suffit pas',
  hook: 'Tu comprends la phrase quand tu la lis, et elle ne sort pas quand tu dois la dire. La semaine cherche où se perd la phrase.',
  where: 'le cours d’espagnol',
  focus: 'la phrase à dire demain',
  days: [
    {
      day: 1,
      title: 'Repérer',
      card: {
        scene: 'Tu lis une phrase en espagnol et tu la comprends. Devant quelqu’un, la même phrase ne sort pas.',
        question: 'Où est le problème ?',
        choices: [
          {
            id: 'vocab',
            label: 'Dans le vocabulaire : il en manque.',
            ok: false,
            verdict: 'Tu comprends la phrase, donc les mots sont là. Ce qui manque, c’est le chemin pour les sortir.',
          },
          {
            id: 'output',
            label: 'Pas à l’entrée, à la sortie : lire n’est pas dire.',
            ok: true,
            verdict: 'Deux gestes différents. Tu entraînes celui que tu sais déjà faire, et l’autre reste neuf.',
          },
        ],
      },
      alt: {
        scene: 'Tu reconnais 8 mots sur 10 à l’écrit. À l’oral, tu en produis 2, et tu hésites.',
        question: 'Que montrent ces deux chiffres ?',
        choices: [
          {
            id: 'forgot',
            label: 'Tu as oublié six mots.',
            ok: false,
            verdict: 'Ils sont là quand tu lis. Ce n’est pas la mémoire qui manque, c’est le rappel.',
          },
          {
            id: 'two',
            label: 'Reconnaître et produire sont deux gestes différents.',
            ok: true,
            verdict: 'La différence entre 8 et 2, c’est exactement le travail de la semaine.',
          },
        ],
      },
      hint: 'Tu comprends déjà. Ce n’est donc pas l’entrée qu’il faut travailler.',
      gained: 'Tu sais où se perd la phrase : à la sortie, pas à l’entrée.',
    },
    {
      day: 2,
      title: 'Choisir où agir',
      card: {
        scene: 'Deux façons de t’entraîner ce soir : relire la liste, ou dire les phrases à voix haute sans regarder.',
        question: 'Laquelle tu choisis ?',
        choices: [
          {
            id: 'reread',
            label: 'Relire la liste, deux fois, pour être sûr.',
            ok: false,
            verdict: 'Relire renforce la reconnaissance : le geste que tu sais déjà faire.',
          },
          {
            id: 'say',
            label: 'Dire à voix haute, sans regarder, même mal.',
            ok: true,
            verdict: 'C’est le seul exercice qui travaille la sortie. Mal dire reste un pas en avant.',
          },
        ],
      },
      alt: {
        scene: '20 minutes de relecture : 9 sur 10 en lecture. 20 minutes de rappel : 7 sur 10 en lecture, 5 phrases dites.',
        question: 'Lequel gardes-tu ?',
        choices: [
          {
            id: 'read',
            label: 'La relecture : le score est meilleur.',
            ok: false,
            verdict: 'Le score mesure la lecture. Il est meilleur dans la colonne que tu maîtrises déjà.',
          },
          {
            id: 'recall',
            label: 'Le rappel : il travaille ce qui te manque.',
            ok: true,
            verdict: 'Cinq phrases dites valent mieux que neuf lignes relues. La semaine avance par la sortie.',
          },
        ],
      },
      hint: 'Choisis l’exercice qui te fait produire, pas celui qui te rassure.',
      gained: 'Tu sais choisir l’exercice qui travaille la sortie, pas l’entrée.',
    },
    {
      day: 3,
      title: 'Nommer',
      card: {
        scene: 'Ton prof dit : « tu manques de pratique ». Toi, tu vois que tu comprends tout et que tu ne dis rien.',
        question: 'Comment tu nommes le problème ?',
        choices: [
          {
            id: 'practice',
            label: 'Un manque de pratique.',
            ok: false,
            verdict: 'Ce nom ne dit pas quoi faire. Pratiquer quoi ? La lecture, encore ?',
          },
          {
            id: 'recall',
            label: 'La reconnaissance sans rappel : je sais reconnaître, je ne sais pas produire.',
            ok: true,
            verdict: 'Ce nom désigne le geste à entraîner. Il rend la séance de demain évidente.',
          },
        ],
      },
      alt: {
        scene: 'Titre de ton carnet, en une ligne, pour toi dans un mois.',
        question: 'Lequel te dit quoi faire ?',
        choices: [
          {
            id: 'bad',
            label: '« Je suis mauvais à l’oral. »',
            ok: false,
            verdict: 'Ce titre juge une personne. Il ne donne aucun geste.',
          },
          {
            id: 'good',
            label: '« Je reconnais sans produire : dire cinq phrases par jour. »',
            ok: true,
            verdict: 'Le constat et l’action tiennent dans la même ligne.',
          },
        ],
      },
      hint: 'Un nom utile désigne un geste à faire, pas une personne à juger.',
      gained: 'Tu nommes le manque de rappel, et tu sais quel geste l’entraîne.',
    },
    {
      day: 4,
      title: 'Prouver',
      card: {
        scene: 'Avant de te dire « je progresse », tu veux une preuve que ce n’est pas une impression.',
        question: 'Quelle preuve tu cherches ?',
        choices: [
          {
            id: 'feel',
            label: 'Relire la leçon et me sentir à l’aise.',
            ok: false,
            verdict: 'Le confort après relecture, c’est la reconnaissance qui revient. Ce n’est pas la preuve.',
          },
          {
            id: 'say5',
            label: 'Cinq phrases dites à quelqu’un, sans notes, et une trace audio.',
            ok: true,
            verdict: 'La tâche est la même chaque fois, donc les essais se comparent. C’est ça, une preuve.',
          },
        ],
      },
      alt: {
        scene: 'Mardi : 5 phrases, 3 hésitations. Vendredi : 5 phrases, 1 hésitation, même sujet.',
        question: 'Qu’est-ce qui a changé ?',
        choices: [
          {
            id: 'words',
            label: 'Tu as appris plus de mots.',
            ok: false,
            verdict: 'Le nombre de mots n’est pas mesuré. Ce qui est mesuré, ce sont les hésitations.',
          },
          {
            id: 'fewer',
            label: 'La même tâche, moins d’hésitations : la sortie s’est ouverte.',
            ok: true,
            verdict: 'Même tâche, même sujet, moins d’hésitations : c’est une progression réelle.',
          },
        ],
      },
      hint: 'La preuve, c’est la même tâche deux fois, pas une sensation.',
      gained: 'Tu sais prouver que tu produis, pas seulement que tu reconnais.',
    },
    {
      day: 5,
      title: 'Réparer sans casser',
      card: {
        scene: 'Tu te trompes au milieu d’une phrase, et tu t’arrêtes net. La personne attend.',
        question: 'Que fais-tu ?',
        choices: [
          {
            id: 'restart',
            label: 'Je recommence la phrase depuis le début, jusqu’à ce qu’elle soit juste.',
            ok: false,
            verdict: 'Trois départs pour une phrase coupent l’échange. La personne finit par ne plus écouter.',
          },
          {
            id: 'finish',
            label: 'Je finis la phrase, puis je la redis juste.',
            ok: true,
            verdict: 'La phrase reste entière, et la correction arrive après. Les deux gestes tiennent.',
          },
        ],
      },
      alt: {
        scene: 'Tu dis « he tenido » au lieu de « tenía ». La personne comprend quand même et continue.',
        question: 'Qu’est-ce que ça t’apprend ?',
        choices: [
          {
            id: 'grammar',
            label: 'Qu’il faut plus de grammaire avant de parler.',
            ok: false,
            verdict: 'La grammaire ne s’installe pas avant l’usage. Ici, l’échange a tenu malgré l’erreur.',
          },
          {
            id: 'after',
            label: 'L’erreur n’arrête pas l’échange : la correction peut venir après.',
            ok: true,
            verdict: 'Une phrase finie vaut mieux qu’une phrase parfaite jamais terminée.',
          },
        ],
      },
      hint: 'Une erreur en pleine phrase ne casse rien, si tu finis la phrase.',
      gained: 'Tu sais traverser une erreur sans casser la phrase.',
    },
    {
      day: 6,
      title: 'Suivre le cas voisin',
      card: {
        scene: 'Même geste, autre porte : écrire. Tu comprends un message en espagnol et tu mets vingt minutes à répondre.',
        question: 'Que vérifies-tu en premier ?',
        choices: [
          {
            id: 'alone',
            label: 'Que j’écris la réponse sans traducteur, puis je vérifie.',
            ok: true,
            verdict: 'Écrire d’abord, vérifier ensuite : c’est le même geste que dire, avec du temps en plus.',
          },
          {
            id: 'translate',
            label: 'Que j’écris avec le traducteur pour aller plus vite.',
            ok: false,
            verdict: 'Le traducteur produit à ta place. La sortie reste fermée, et le temps ne baisse pas.',
          },
        ],
      },
      alt: {
        scene: 'Deux réponses au même message : la première en 2 minutes avec traducteur, la seconde en 6 sans, avec deux fautes.',
        question: 'Laquelle compte pour la semaine ?',
        choices: [
          {
            id: 'fast',
            label: 'La première : elle est rapide et juste.',
            ok: false,
            verdict: 'Rapide et juste, mais écrite par une machine. Ce n’est pas toi qui as parlé.',
          },
          {
            id: 'mine',
            label: 'La seconde : elle est de toi, fautes comprises.',
            ok: true,
            verdict: 'Deux fautes de toi valent mieux qu’une phrase parfaite de quelqu’un d’autre.',
          },
        ],
      },
      hint: 'La sortie reste la sortie, même sur un clavier.',
      gained: 'Tu appliques le même geste à l’écrit, sans traducteur.',
    },
    {
      day: 7,
      title: 'Sans indice',
      card: {
        scene:
          'Quelqu’un te demande de raconter ta journée, sans préparation, et tu n’as aucun mot sous les yeux. Aucun indice. Tu dois parler et le noter.',
        question: '',
        choices: [],
      },
      alt: {
        scene: 'Tu dois raconter trois choses de ta journée, à voix haute, maintenant.',
        question: 'Que dois-tu décider ?',
        choices: [],
      },
      hint: 'Ce qui a marché la première fois : produire d’abord, corriger ensuite, sans casser la phrase.',
      gained: 'Tu viens de parler sans préparation, sur un sujet que je ne t’ai pas donné. C’est ça, la preuve.',
      proof: {
        prompt:
          'Écris, dans l’ordre, ce que tu fais. Trois lignes suffisent : ce que tu produis, comment tu réagis à une erreur, et ce qui te servira de preuve.',
        model:
          '1. Je dis trois phrases sans notes, même avec des fautes, et je ne recommence pas la phrase. 2. Si je me trompe, je finis la phrase puis je la redis juste. 3. Je garde une trace (audio ou message écrit sans traducteur) avec la même tâche pour comparer dans une semaine.',
      },
    },
  ],
}
