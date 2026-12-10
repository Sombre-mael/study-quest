// Applique neon/schema.sql à la base Neon.
//
//   DATABASE_URL='postgresql://…' node scripts/neon-migrate.mjs
//
// La chaîne de connexion vient de la console Neon (Connection string, mode
// "Pooled"). Elle ne doit jamais entrer dans git : mets-la dans .dev.vars pour
// le développement local, et dans `wrangler secret put DATABASE_URL` pour la
// production.
import { readFileSync } from 'node:fs'
import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL manque. Exemple :\n  DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" node scripts/neon-migrate.mjs')
  process.exit(1)
}

const sql = neon(url)
const source = readFileSync(new URL('../neon/schema.sql', import.meta.url), 'utf8')

// Une instruction par « ; » en fin de ligne : le schéma n'en contient pas
// ailleurs, et le pilote HTTP n'accepte qu'une instruction à la fois.
const statements = source
  .split(/;\s*\n/)
  .map((part) => part.trim())
  .filter((part) => part.length > 0)

for (const statement of statements) {
  await sql.query(statement)
  const first = statement.split('\n').find((line) => line.trim() && !line.trim().startsWith('--'))
  console.log(`✓ ${(first ?? '').trim().slice(0, 70)}`)
}

console.log(`\n✓ Schéma appliqué (${statements.length} instructions)`)
