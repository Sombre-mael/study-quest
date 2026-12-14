import { chromium } from 'playwright'

const base = 'https://study-planner.sombremael.workers.dev'
const OUT = process.env.TEMP ?? '/tmp'
const today = new Date().toISOString().slice(0, 10)
const browser = await chromium.launch({ channel: 'chrome' })
const context = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.addInitScript((date) => {
  localStorage.setItem('study-planner:accord', JSON.stringify({ accepted: true, reminders: false, date }))
}, today)

await page.goto(base + '/', { waitUntil: 'networkidle' })
const bundle = await page.evaluate(() => [...performance.getEntriesByType('resource')].map((r) => r.name).find((n) => n.includes('/assets/index-')))
console.log('BUNDLE', bundle)

await page.getByPlaceholder('Tenir 20 minutes de conversation en espagnol').fill('Parler 10 minutes sans notes')
await page.getByRole('radio', { name: 'Métier' }).click()
await page.getByRole('button', { name: /Forger la quête/i }).click()
await page.waitForTimeout(700)

const home = await page.evaluate(() => document.body.innerText)
console.log('HOME', { defi: home.includes('DÉFI · 7 JOURS'), personnage: home.includes('TON PERSONNAGE') })

await page.getByRole('button', { name: 'En réunion, quand je dois prendre la parole' }).click()
await page.getByRole('button', { name: /Voir le geste/i }).click()
await page.waitForTimeout(600)
const pasText = await page.locator('#pas').innerText()
console.log('GESTE-SITUATION', pasText.includes('tu veux dire en réunion'))
console.log('DEBORDEMENT', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
await page.locator('#pas').scrollIntoViewIfNeeded()
await page.screenshot({ path: `${OUT}/lv-pas.png` })

await page.getByLabel('Plus').click()
await page.getByText('Limite quotidienne et minuteur…').click()
await page.waitForTimeout(600)
console.log('REGLAGES-ATTENTE', (await page.locator('[role="dialog"]').innerText()).includes('Ton premier pas d’abord'))
await page.screenshot({ path: `${OUT}/lv-reglages.png` })
await page.keyboard.press('Escape')
await page.waitForTimeout(300)

await page.goto(base + '/stats', { waitUntil: 'networkidle' })
const stats = await page.evaluate(() => document.body.innerText)
console.log('STATS', {
  titre: stats.toLowerCase().includes('ce qui est vraiment arrivé'),
  quete: stats.includes('quête écrite'),
  zero: stats.includes('0\npas tenus'),
  debordement: await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
})
await page.screenshot({ path: `${OUT}/lv-stats.png` })

await page.goto(base + '/', { waitUntil: 'networkidle' })
console.log('PAS-STATUT', (await page.locator('#pas').innerText()).replace(/\n+/g, ' | ').slice(0, 300))
await page.locator('#pas').getByRole('button', { name: 'C’est mon pas' }).click()
await page.waitForTimeout(600)
const dialog = page.locator('[role="dialog"]')
console.log('DIALOG-OUVERT', await dialog.count(), (await dialog.innerText().catch(() => 'aucun')).replace(/\n+/g, ' | ').slice(0, 160))
await page.screenshot({ path: `${OUT}/lv-dialog.png` })
await page.locator('#pas').getByRole('button', { name: /fait/i }).click()
await page.waitForTimeout(600)
console.log('DIALOG-PRET', await dialog.count(), await dialog.evaluate((el) => [...el.querySelectorAll('button')].map((b) => JSON.stringify(b.innerText)).join(' / ')))
await dialog.getByRole('button', { name: /fait/i }).click()
await page.waitForTimeout(600)
await dialog.locator('input').fill('J’ai parlé en premier, mais je me suis perdu au milieu.')
await dialog.getByRole('button', { name: /Ça a marché/i }).click()
await page.waitForTimeout(700)
console.log('POINT', (await dialog.innerText()).includes('Ce que tu viens d’accomplir'))
await dialog.getByRole('button', { name: /Continuer/ }).click()

await page.goto(base + '/stats', { waitUntil: 'networkidle' })
const after = await page.evaluate(() => document.body.innerText)
console.log('STATS-APRES', { pas: after.includes('pas tenu'), retour: after.includes('retour écrit'), zero: after.includes('0\npas tenus') })
console.log('ERREURS', errors.slice(0, 4))
await browser.close()
