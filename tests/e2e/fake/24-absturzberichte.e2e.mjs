import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot, expect, restartApp, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'

/** Alle Dateien unter `folder`, relativ, mit `/` getrennt; ein fehlender Ordner ist leer. */
async function filesUnder(folder, prefix = '') {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => [])
  const found = []
  for (const entry of entries) {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) found.push(...(await filesUnder(join(folder, entry.name), name)))
    else found.push(name)
  }
  return found
}

/**
 * Kopie von `CRASH_REPORT_FOLDERS` in `src/main/adapters/electron/diagnostics-prune.ts`:
 * Die Unterordner von Crashpad, die `pruneCrashReports` aufräumt. Die E2E-Fälle laufen
 * als `.mjs` gegen die gebaute App und importieren nichts aus `src/`; ändert sich die
 * Liste dort, ändert sie sich hier mit.
 */
const CRASH_REPORT_FOLDERS = ['pending', 'completed', 'reports']

// Absturzberichte liegen lokal in der Ablage von Crashpad (technik/183, 188). Der Fall
// zeigt, wo sie je System liegen; `pruneCrashReports` muss genau diese Ablage kennen.
test.describe('Absturzberichte', () => {
  test('legt nach einem Absturz des Hauptprozesses einen Bericht in der Ablage von Crashpad ab', async () => {
    const crashpad = join(e2eRoot, 'profile', 'Crashpad')
    await host.process.crashMain()
    const dumps = () => filesUnder(crashpad).then((files) => files.filter((file) => file.endsWith('.dmp')))
    try {
      // Unter macOS entsteht der Bericht in `new/` und wandert fertig nach `pending/`. `new/` rührt
      // das Aufräumen nicht an; darum zählt erst der fertige Bericht.
      await waitUntil(
        async () => {
          const found = await dumps()
          return found.length > 0 && !found.some((dump) => dump.startsWith('new/'))
        },
        {
          timeout: 30_000,
          timeoutMsg:
            'Nach dem Absturz liegt kein fertiger Bericht (.dmp) unter Crashpad, nur einer in new/ oder keiner.'
        }
      )
      const files = await filesUnder(crashpad)
      const extensions = [
        ...new Set(files.map((file) => (file.includes('.') ? file.slice(file.lastIndexOf('.')) : file)))
      ]
      const folders = [...new Set(files.map((file) => file.split('/').slice(0, -1).join('/')))]
      // Für das Ticket und die CI: So sieht die Ablage auf diesem System aus.
      console.log(
        `[absturzberichte] ${process.platform}: Ordner ${JSON.stringify(folders)}, Endungen ${JSON.stringify(extensions)}`
      )
      console.log(`[absturzberichte] Dateien: ${JSON.stringify(files)}`)
      const found = await dumps()
      expect(found.length).toBeGreaterThan(0)
      // Jeder Bericht liegt in einem Ordner, den `pruneCrashReports` kennt.
      for (const dump of found) {
        const folder = dump.split('/').slice(0, -1).join('/')
        expect(CRASH_REPORT_FOLDERS, `Ordner von ${dump}`).toContain(folder)
      }
    } finally {
      // Die App ist tot; die nächsten Dateien brauchen eine laufende.
      await restartApp()
    }
  })
})
