// Mise en production du Worker (et de l'app qu'il sert) en une commande :
// `pnpm deploy`. Même enchaînement que .github/workflows/deploy-worker.yml,
// mais joué depuis la machine et la session `wrangler login` locales, pour
// pouvoir livrer sans attendre GitHub Actions.
import { spawnSync } from 'node:child_process'

/** Une étape, en héritant du terminal : les invites de wrangler restent visibles. */
function run(step, command) {
  console.log(`\n▸ ${step}`)
  const { error, status } = spawnSync(command, { shell: true, stdio: 'inherit' })
  if (error) {
    console.error(error.message)
    process.exit(1)
  }
  if (status !== 0) {
    console.error(`\n✗ Échec : ${step}`)
    process.exit(status ?? 1)
  }
}

// Le Worker sert aussi les fichiers statiques : dist/client doit exister avant
// le déploiement, construit ici à la racine (BASE_URL=/).
run('Construire le site et le Worker', 'pnpm run build')

// Les migrations passent avant le code : un Worker neuf trouve sa base à jour.
// --force : sans terminal interactif dans un script, wrangler attendrait sinon
// une confirmation.
run(
  'Appliquer les migrations D1 distantes',
  'pnpm exec wrangler d1 migrations apply study-planner --remote --force',
)

// Déploie le Worker et ses assets, puis réinstalle le cron (wrangler.jsonc).
run('Déployer le Worker', 'pnpm exec wrangler deploy')

console.log('\n✓ Worker déployé : https://study-planner.sombremael.workers.dev')
