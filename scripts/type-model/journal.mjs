/** Liest ein einzelnes Journal ohne Schreibzugriff. Nur abgeschlossene Zeilen gehören zum Bestand. */
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { loadBundled } from '../lib/bundled-command.mjs'
import { operations } from './operations.mjs'

export function journalPath(root = process.cwd()) {
  const home = homedir()
  const base =
    process.platform === 'darwin'
      ? join(home, 'Library', 'Application Support')
      : process.platform === 'win32'
        ? (process.env.APPDATA ?? join(home, 'AppData', 'Roaming'))
        : (process.env.XDG_CONFIG_HOME ?? join(home, '.config'))
  const name = createHash('sha256').update(root).digest('hex') + '.jsonl'
  return join(base, 'Minimap', 'agent-inbox', name)
}

export async function replayJournal(path) {
  const module = await loadBundled('src/main/agent-inbox/delivery-journal.ts')
  const codec = /** @type {typeof import('../../src/main/agent-inbox/delivery-journal.ts') | undefined} */ (
    /** @type {unknown} */ (module)
  )
  if (!codec) throw Error('Für den Journalimport bitte die Projektpakete installieren.')
  const bytes = readFileSync(path)
  const end = bytes.lastIndexOf(10)
  if (end < 0) throw Error('Keine vollständige Journalzeile gefunden.')
  const lines = bytes.subarray(0, end).toString('utf8').split('\n')
  // recover prüft auch Migration und Reihenfolge der Formatversionen. Kein Öffnen der App-Datei über den schreibenden Adapter.
  const journal = new codec.DeliveryJournal(
    {
      lines,
      async append() {
        throw Error('Nur Lesezugriff')
      },
      async close() {}
    },
    () => {}
  )
  if (!journal.recover()) throw Error('Ungültiges oder inkompatibles Zustellungsjournal. Import verworfen.')
  const samples = []
  const rows = new Map()
  let at = -1,
    delayed = 0
  function save() {
    const snapshot = operations(
      { journalAvailable: true, deliveries: [...rows.values()], revision: 0 },
      new Date(at).toISOString()
    )
    samples.push({ ...snapshot, source: 'journal', stuck: null, revision: null })
  }
  for (const line of lines) {
    const changes = JSON.parse(line).deliveries
    if (!changes?.length) continue
    // Eine Sammelzeile ist atomar. Bei rückläufiger Uhr bleibt die Dateireihenfolge maßgeblich.
    const next = changes.reduce((latest, row) => Math.max(latest, row.updatedAt), -1)
    if (next < at) delayed++
    if (at >= 0 && Math.floor(next / 86400000) > Math.floor(at / 86400000)) save()
    at = Math.max(at, next)
    for (const row of changes) rows.set(row.id, codec.deliveryView(row))
  }
  if (at < 0) throw Error('Journal enthält keine Zustellungen.')
  save()
  return { samples, delayed, partial: end !== bytes.length - 1 }
}
