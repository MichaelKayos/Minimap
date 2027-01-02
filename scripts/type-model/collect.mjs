/** Projektüberblick und Fallow nur bei gezielter Aktualisierung lokal ausführen. */
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { maintenance } from './facts.mjs'

function collect(args) {
  try {
    return JSON.parse(
      execFileSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 96 * 1024 * 1024, timeout: 240000 })
    )
  } catch {
    console.warn('Keine Messung für', args[0])
    return null
  }
}
const output = process.argv[2] ?? 'Inspector'
const result = collect(['scripts/dev/ueberblick.mjs', 'entscheidungen', '--json'])
const backlog = result?.daten?.abnahme
const health = maintenance(
  collect(['node_modules/fallow/bin/fallow', 'health', '--format', 'json', '--report-only', '--since', '30d'])
)
const data = {
  stamp: new Date().toISOString(),
  commit: result?.herkunft?.commit,
  day: result?.herkunft?.tag,
  health,
  approvals: Array.isArray(backlog) ? backlog.map(({ bereich, anzahl }) => ({ area: bereich, count: anzahl })) : null
}
mkdirSync(output, { recursive: true })
writeFileSync(join(output, 'Projektlage.json'), JSON.stringify(data))
console.log('Änderungsschwerpunkte:', health?.files.length, 'Bereiche mit Abnahmen:', data.approvals?.length)
