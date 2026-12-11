# Study Quest

**Ce que tu veux devenir, version quête.**

La plupart des applis te donnent une liste de choses à faire. Study Quest te
demande autre chose : ce que tu veux devenir. Tu écris une phrase — « tenir
20 minutes de conversation en espagnol », « courir 10 km sans marcher »,
« savoir défendre une idée sans notes » — tu choisis le domaine de ta vie que
ça touche, et l'app en fait une quête : des cartes à écrire, une épreuve à
passer, un personnage qui change pour de vrai.

Pas de compte, pas d'abonnement, pas de tableau abandonné au bout de trois
jours : une app sur ton téléphone, un objectif clair, et la satisfaction de le
voir avancer.

## La carte : cinq domaines de vie

**[Essayer Study Quest en ligne](https://study-quest-bay.vercel.app/)** · Sans compte.

C'est le Worker qui sert l'app : c'est aussi lui qui envoie les rappels app
fermée, sur ce domaine.

![Une quête Study Quest en cours : objectif, prochaine action et progression du personnage](https://github.com/user-attachments/assets/68f40a68-60b0-466a-b3d6-87b7d5011e67)

**À tester :** crée une quête « Réviser les bases de JavaScript », ajoute une carte,
puis lance une épreuve pour voir comment ton personnage progresse.

Le monde n'est pas fait de matières, il est fait de ce qui compte. Cinq
domaines, toujours les mêmes :

| Domaine | Ce que c'est |
| --- | --- |
| **Corps** | santé, énergie, mouvement |
| **Esprit** | apprendre, comprendre, penser |
| **Liens** | famille, amis, présence |
| **Métier** | travail, argent, projets |
| **Création** | faire, inventer, montrer |

Chaque objectif rejoint un domaine et y devient une quête. Un domaine sans
quête reste fermé : la carte ne montre que ce que tu as décidé d'aller
chercher, et le déséquilibre saute aux yeux — un esprit bien rempli, un corps
vide. Déplacer un objectif d'un domaine à l'autre emporte ses cartes et ses
épreuves avec lui, sans rien perdre.

## Une quête, pas une tâche

**Un objectif, pas une page blanche.** Écris ce que tu veux atteindre, et la
personne que ça fait de toi. L'objectif devient une quête dans le monde ; ses
cartes sont les pas, son épreuve est le passage à l'acte.

**Des cartes qui t'appartiennent.** Une carte, c'est une question et sa réponse,
écrites par toi. Cinq cartes au plus par passage, et rien ne s'écrit avant la
dernière réponse : quitter en cours de route ne coûte rien.

**Le brouillard comme adversaire.** Une quête commence dans le brouillard. Trois
cartes sur cinq la font avancer, un échec la rendort sans effacer la constance.
Rien n'est perdu : ce qui a été attaqué peut être attaqué de nouveau.

## Un personnage qui raconte ton profil

Savoir et Mémoire mesurent ce que tu tiens ; Concentration, ce que tu travailles
ces deux semaines ; Discipline, tes jours d'actes ; Audace, le brouillard que tu
attaques. Le niveau est la somme des cinq : il ne récompense pas l'ancienneté,
il dessine une personne.

La fiche complète ajoute trois aspirations (« la personne que je veux être »,
« ce que je veux savoir faire », « ce que je ne remets plus à demain »), un
écusson, et des titres qui se débloquent sur des conditions réelles —
Archiviste, Bâtisseur, Cartographe, Héritier. De quoi regarder où tu vas, pas
seulement où tu es.

## Et le planning ?

Il est toujours là, mais il n'est plus le centre. Quand une semaine de révisions
s'impose, Study Quest répartit les séances, propose des techniques (résumés,
fiches, exercices, annales), tient une limite quotidienne et imprime la semaine.
Le minuteur plein écran enchaîne les blocs et coche la séance tout seul.

Ce que le planning a déjà travaillé hors de tes quêtes n'est pas jeté : ça
devient **ton terrain**, la zone sous les domaines, celle qui recueille
l'historique. Ce terrain nourrit le monde, il ne le remplace plus.

## Commencer

1. Ouvre l'app : tu arrives sur **tes objectifs**, pas sur un planning vide.
2. Écris un objectif, dis ce qu'il fait de toi, choisis son domaine.
3. Forge la quête, ouvre-la, écris tes premières cartes, passe l'épreuve.

## Une app, pas un site

Study Quest s'installe sur l'écran d'accueil de ton téléphone ou de ton
ordinateur : elle s'ouvre en plein écran, comme une application, et continue de
fonctionner **sans connexion** — dans le métro, en cours, en vacances. Une
barre « Installer Study Quest » propose l'installation à la première visite.

## Tes données restent chez toi

Sans compte, tout est enregistré dans ton navigateur, sur ton appareil : aucun
serveur, aucune donnée envoyée. Personne d'autre que toi ne voit tes objectifs.
En contrepartie, tes données suivent cet appareil et ce navigateur : garde la
même installation pour retrouver ta progression. Un compte (facultatif, voir
plus bas) copie le planning sur un serveur à toi.

L'app demande aussi au navigateur de conserver ses données (stockage
persistant) ; le menu **Plus** indique si c'est accordé. Et pour ne rien perdre
— téléphone changé, navigateur réinstallé, cache vidé — le menu **Plus**
propose **Exporter mes données** : un fichier
`study-quest-….json` avec tout ton monde, à garder quelque part.
**Importer une sauvegarde…** le remet en place, sur cet appareil ou sur un
autre.

## Les rappels qui arrivent app fermée (facultatif)

Une page statique ne peut rien envoyer quand l'app est fermée. Le Worker
(`src/worker/index.ts`) s'en charge, avec une base D1 et un cron horaire. Le
plan complet est dans `PLAN-RAPPELS.md` ; ce qui en sort aujourd'hui :

- le **rappel quotidien** à l'heure choisie, qui nomme la séance du jour — celui
  qui tient une série ;
- le **rattrapage du soir**, seulement quand rien n'a encore été étudié ;
- le **rappel doux** quand une quête n'a pas bougé depuis douze jours ;
- l'**épreuve**, trois jours avant puis la veille ;
- le **rendez-vous du dimanche** : la revue de la semaine ;
- la **relance après absence**, à trois jours puis à sept jours de silence, et
  plus rien ensuite tant que l'app reste fermée.

Deux notifications par jour au maximum, et aucune entre 21 h 30 et 8 h.

Ce qui quitte alors l'appareil, et rien de plus : un abonnement push, les
phrases des rappels, leurs heures, le titre d'une quête endormie, le titre et
la date des épreuves proches (trois au plus) et la date de la dernière
ouverture. Les objectifs, les cartes et le journal restent dans le navigateur.
Chaque rappel se tait le jour où il n'a plus de raison d'être. Sans Worker, le
rappel reste local et n'arrive qu'à l'ouverture — le réglage le dit
explicitement.

L'autorisation ne se demande pas au hasard : à la première visite, un écran
explique ce que fait l'app, ce qui sort du téléphone, et pourquoi le navigateur
va demander une autorisation. Il propose une heure et deux issues — **D'accord,
rappel à X h** ou **Continuer sans rappels**. Le navigateur affiche ensuite sa
propre demande, qu'aucune page ne peut éviter ; elle vient d'un vrai clic, donc
elle est comprise au lieu d'être rejetée. Si le navigateur refuse, l'app reste
utilisable et les réglages expliquent comment rouvrir les notifications.

Les notifications n'ont pas de son choisi — Android joue le son du système,
iPhone ne joue rien. La vibration de la notification (Android) et les sons dans
l'app (fin de bloc, carte validée, coffre, niveau) sont réglés dans les
réglages, section **Sons**.

Pour l'activer :

1. `node scripts/generate-vapid.mjs` écrit les clés dans `.dev.vars` (ignoré
   par git) ; renseigne `VAPID_SUBJECT` avec une adresse `mailto:` réelle.
2. `npx wrangler d1 create study-planner`, puis colle l'identifiant obtenu dans
   `wrangler.jsonc`.
3. `npx wrangler d1 migrations apply study-planner --remote`.
4. `npx wrangler secret put VAPID_SUBJECT`, puis `VAPID_PUBLIC_KEY` et
   `VAPID_PRIVATE_KEY`.
5. `pnpm deploy`.

`pnpm deploy` enchaîne build, migrations D1 distantes et `wrangler deploy`
(`scripts/deploy.mjs`), avec la session `wrangler login` de la machine : c'est
la mise en production depuis un poste, sans CI.

En production, ces étapes sont aussi rejouées par
`.github/workflows/deploy-worker.yml` à chaque push sur `main` : build,
migrations D1 distantes, puis `wrangler deploy`. Il lui faut deux secrets de
dépôt, `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID`.

Le cron tourne toutes les heures (`triggers.crons`) : chaque appareil n'est
parlé qu'une fois l'heure locale qu'il a choisie passée, et jamais deux fois
le même jour. Changer les clés VAPID rend caduques tous les abonnements
existants.

## Un compte pour retrouver ton planning (facultatif)

Le menu **Plus** propose **Compte et synchronisation…**. Avec un compte, le
planning entier est copié dans une base Postgres Neon, derrière une adresse
e-mail et un mot de passe. Un autre appareil connecté retrouve le même plan,
et un navigateur nettoyé aussi. Sans compte, rien ne change : tout reste local.

- Le mot de passe n'est jamais stocké : la base garde une empreinte PBKDF2
  (100 000 tours, SHA-256 — le maximum que Cloudflare accepte). Chaque appareil reçoit un jeton, stocké lui aussi
  sous forme d'empreinte seulement.
- Une révision par compte. Un appareil qui écrit sur une copie déjà dépassée
  est refusé, et l'app demande lequel des deux plannings garder : aucun
  écrasement silencieux.
- Une modification part 1,2 s après la dernière touche. **Sauvegarder
  maintenant** force l'envoi.

Mise en place, une fois :

1. Crée un projet sur `console.neon.tech`, puis copie la chaîne de connexion
   **Pooled** (`postgresql://…?sslmode=require`).
2. `DATABASE_URL='postgresql://…' node scripts/neon-migrate.mjs` crée les
   tables `accounts`, `sessions` et `planners` (voir `neon/schema.sql`).
3. Mets la chaîne dans `.dev.vars` (ignoré par git) pour le développement local.
4. `npx wrangler secret put DATABASE_URL` pour le Worker déployé.

Le code : `src/worker/planner.ts` (routes), `src/worker/auth.ts` (mots de passe
et jetons), `src/worker/db.ts` (client Neon), `src/lib/sync.ts` (client et
synchronisation), `src/app/AccountDialog.tsx` (l'écran). Les rappels restent
dans D1 : ils n'ont pas besoin d'un compte.

## Pour qui ?

À ceux qui abandonnent les to-do lists parce qu'elles donnent du travail sans
donner de direction : une langue à parler, un corps à remettre en mouvement, une
œuvre à finir, une habitude à tenir. Aux étudiants qui révisent mieux avec un
objectif clair, un minuteur et une petite récompense au bout. Et à ceux qui ont
simplement envie de voir leur année dessinée autrement qu'en cases cochées.

## Le style

Pixel art assumé : écran sarcelle, cartes crème à cadre d'encre, polices
pixelisées, ombres dures, aucun coin arrondi. Ton compagnon de route, un
étudiant pixelisé en sweat bleu, t'accueille au premier lancement et veille sur
ton monde vide — il s'étire, sautille et te glisse un mot d'encouragement de
temps en temps (sans jamais s'agiter si tu as demandé moins d'animations).

---

Fait avec soin pour avancer sans s'épuiser. Bonne quête.
