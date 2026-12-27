// npm run clean [-- --apply]
// Zeigt die erzeugten Dateien dieses Worktrees mit Größe und Alter und was davon alt ist (infrastructure/40). Erst mit
// --apply löscht es, und nur das Alte unter artifacts/ (COLLECTING). Alles andere löscht man bei Bedarf selbst.
import { rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { COLLECTING, GENERATED_ROOTS, entriesOf, expired, sizeOf } from '../lib/generated-files.mjs'

const args = process.argv.slice(2)
const unknown = args.filter((arg) => arg !== '--apply')
if (unknown.length) {
  console.error(`Unbekannt: ${unknown.join(' ')}. Aufruf: npm run clean [-- --apply]`)
  process.exit(2)
}
const apply = args.includes('--apply')
const root = resolve(import.meta.dirname, '../..')

const size = (/** @type {number} */ value) => `${(value / 1024 / 1024).toFixed(1)} MB`.padStart(11)
const day = (/** @type {number} */ time) => new Date(time).toISOString().slice(0, 10)

console.log('Erzeugte Dateien (was wohin gehört: ENVIRONMENT.md)\n')
for (const name of GENERATED_ROOTS) {
  const entries = await entriesOf(join(root, name))
  if (!entries.length) continue
  console.log(`${size(await sizeOf(join(root, name)))}  ${name}/`)
  if (name !== 'dist' && name !== 'artifacts') continue
  for (const entry of entries.sort((a, b) => a.modified - b.modified))
    console.log(`${size(await sizeOf(join(root, name, entry.name)))}    ${day(entry.modified)}  ${entry.name}`)
}

let count = 0
let failed = 0
console.log(apply ? '\nGelöscht:' : '\nAlt:')
for (const rule of COLLECTING)
  for (const { name, modified } of expired(await entriesOf(join(root, rule.path)), rule, Date.now())) {
    const target = join(root, rule.path, name)
    const line = `${size(await sizeOf(target))}  ${day(modified)}  ${rule.path}/${name}`
    try {
      if (apply) await rm(target, { recursive: true, force: true })
      count += 1
      console.log(line)
    } catch (error) {
      failed += 1
      console.error(`Nicht gelöscht: ${rule.path}/${name} (${error instanceof Error ? error.message : error})`)
    }
  }
if (!count && !failed) console.log('  nichts')
else if (!apply) console.log(`\n${count} Einträge. Löschen: npm run clean -- --apply`)
process.exitCode = failed ? 1 : 0
