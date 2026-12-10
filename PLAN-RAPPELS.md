# Plan des rappels : faire revenir le joueur

> État : les cinq lots sont écrits dans le code. Il reste à déployer
> (`pnpm deploy`, qui applique la migration 0004) puis à regarder sur le vrai
> site.

Ce que le joueur voit aujourd'hui, ce qui manque, et dans quel ordre le faire.
Chaque étape est petite et se vérifie sur le vrai site.

## Où on en est (mesuré, pas supposé)

- Base D1 en production : **0 appareil abonné** (`SELECT COUNT(*) FROM push_reminder`).
  Le système de rappels existe, il n'a encore jamais parlé à personne.
- Ce qui est déjà en place :
  - rappel quotidien à une heure choisie, avec les jours d'affilée et les minutes
    qui manquent (`dailyNudgeBody`) ;
  - rappel « ta quête dort » après 12 jours sans mouvement ;
  - bandeau « Ma série s'éteint à minuit » qui demande l'autorisation ;
  - deux interrupteurs dans les réglages ;
  - notification cliquable qui ouvre `/planning` ;
  - un cron horaire (`0 * * * *`) qui envoie ce que l'app a mis en file.
- Ce qui est faible :
  1. **Personne n'active.** L'autorisation se demande au fond des réglages, ou sur
     un bandeau qui n'apparaît que si une série est déjà en cours. Un nouvel
     arrivé ne la voit jamais.
  2. **Un seul moment dans la journée.** Une notification quotidienne rappelle
     l'app une fois. Rien ne parle à midi quand la séance planifiée approche.
  3. **Aucun rappel lié au planning**, qui est pourtant ce qui a une heure.
  4. **Aucune relance après une disparition.** Rien ne va chercher quelqu'un qui
     n'ouvre plus l'app depuis une semaine : le serveur ne connaît même pas la
     dernière ouverture.
  5. **Aucun son.** Le seul son de l'app est le bip de fin de bloc du minuteur.
     Les notifications n'ont ni vibration ni son propre.
  6. **Aucun chiffre.** On ne sait pas combien de notifications sont ouvertes.

## Étape 1 — Demander au bon moment (active le système)

Objectif : passer de 0 à 1 abonnement par appareil, sans harceler.

1. Un seul **écran d'accord à la première visite** (`src/app/Accord.tsx`) :
   ce que fait l'app, ce qui sort du téléphone, l'heure proposée, puis
   `D'accord, rappel à X h` ou `Continuer sans rappels`. Un écran compris vaut
   mieux que trois demandes surgies au hasard.
2. Le clic donne la demande de notification du navigateur, dans le geste. Elle
   ne peut pas être évitée par une page : c'est le navigateur qui l'affiche.
3. Ne plus jamais demander après un refus : le refus est gardé en local, et les
   réglages expliquent où rouvrir les notifications (Chrome, iPhone).
4. Personne n'est bloqué : `Continuer sans rappels` laisse entrer, et les
   réglages permettent d'activer plus tard.

Mesure : nombre d'appareils abonnés / nombre d'appareils qui ouvrent l'app.

## Étape 2 — Avoir une raison de parler plusieurs fois par jour

Règle de base : **deux notifications par jour au maximum**, silence entre 21 h 30
et 8 h. Au-delà, on est désinstallé.

1. **Séance qui approche** — la plus forte. Le planning connaît l'heure de
   chaque bloc. À l'ouverture, l'app envoie au Worker les prochaines séances
   (jour, heure, matière, durée) ; le cron envoie « Ta séance d'espagnol commence
   dans 15 min ».
2. **Relance de la revue hebdo**, le dimanche à 18 h : « Trois minutes et la
   semaine est bouclée ». C'est le rendez-vous qui ramène une fois par semaine.
3. **Épreuve qui approche**, à J-3 puis la veille : « L'épreuve de maths est
   dans 3 jours. Deux cartes ce soir suffisent. »
4. **Relance après absence** (J+3, puis J+7, puis silence) : pour cela il faut
   une dernière date de visite. L'app appelle déjà `syncPush` à chaque
   ouverture : ajouter un champ `seenOn` et une colonne `last_seen_on`.
5. La notification du rappel quotidien quitte le générique « Ta prochaine séance
   t'attend » et nomme la matière prévue aujourd'hui.

## Étape 3 — Sonorités

À dire clairement : **une notification web ne peut pas avoir de son choisi.**
Android joue le son du système, iOS ne joue rien. On ne peut donc pas promettre
un son de notification sur iPhone.

Ce qui marche :
1. **Vibration** dans les options de notification (`vibrate: [80, 60, 80]`) :
   Android seulement, ignorée ailleurs. Un motif distinct par type de rappel
   (court = séance, double = série, long = épreuve).
2. **Sons dans l'app**, là où on est sûr de les jouer : une famille de trois sons
   courts, réutilisant le `chime()` du minuteur (deux sinus, 0,9 s) :
   - `fin de bloc` : 660 → 880 Hz (existe) ;
   - `carte finie` : 520 → 780 Hz ;
   - `coffre ouvert` : 440 → 660 → 880 Hz.
   Un seul fichier `src/lib/sound.ts`, coupé par un réglage « Sons » (défaut :
   allumé, respecte `prefers-reduced-motion` → allumé quand même, mais plus court).
3. **Jamais de son sans image** : chaque son accompagne un changement visible.

## Étape 4 — Mesurer et décider

1. Ajouter `last_seen_on` et `last_notif_at` à `push_reminder`, remplis par
   `syncPush`.
2. Compter l'ouverture : la notification porte `?from=push` dans son URL ; l'app
   note l'arrivée et l'envoie avec le prochain `syncPush`.
3. Trois chiffres à lire chaque semaine, en SQL, sans tableau de bord :
   appareils abonnés, ouvertures après notification, appareils qui se
   désabonnent.
4. Si le taux d'ouverture d'un type de rappel passe sous 10 % sur deux semaines,
   on le coupe.

## Ordre de travail proposé

| Lot | Contenu | Pourquoi d'abord |
| --- | --- | --- |
| A | Demande après la première séance + après le premier coffre | Sans abonné, rien d'autre ne sert |
| B | Séance qui approche (planning → Worker → cron) | Le rappel le plus utile, lié à une heure |
| C | Vibration + réglage « Sons » + sons de carte et de coffre | Rend l'app agréable, pas seulement utile |
| D | Revue hebdo, épreuve à J-3, relance après absence | Ramène ceux qui ont disparu |
| E | Mesure et coupure des rappels inutiles | Évite d'abîmer ce qui marche |

Le lot A se vérifie en une capture : première séance notée, la ligne apparaît,
`Oui` accepte, la base montre un appareil de plus.
