// Eigenschaft: Nach einem Absturz des Hauptprozesses liegt ein Bericht in der Ablage von Crashpad, in
// einem Ordner, den `pruneCrashReports` aufräumt (reliability/11, reliability/12). Den Absturz löst der Treiber aus,
// kein Nutzer. Übernommen aus dem alten Fall 24-absturzberichte (testing/53, testing/54).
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
 * Kopie von `CRASH_REPORT_FOLDERS` in `src/main/adapters/electron/diagnostics-prune.ts`: die Unterordner
 * von Crashpad, die `pruneCrashReports` aufräumt. Die E2E läuft gegen die gebaute App und importiert
 * nichts aus `src/`; ändert sich die Liste dort, ändert sie sich hier mit.
 */
const CRASH_REPORT_FOLDERS = ['pending', 'completed', 'reports']
const crashpad = join(e2eRoot, 'profile', 'Crashpad')
const dumps = async () => (await filesUnder(crashpad)).filter((file) => file.endsWith('.dmp'))
const folderOf = (file) => file.split('/').slice(0, -1).join('/')

test.describe('Eigenschaft › Nach einem Absturz', () => {
  test('Ein Absturz des Hauptprozesses legt einen Bericht in einen Ordner, den das Aufräumen kennt', async () => {
    try {
      await test.step('Der Hauptprozess stürzt ab: ein fertiger Bericht (.dmp) liegt unter Crashpad', async () => {
        await host.process.crashMain()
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
        expect((await dumps()).length).toBeGreaterThan(0)
      })

      await test.step('Jeder Bericht liegt in einem Ordner, den pruneCrashReports aufräumt', async () => {
        const files = await filesUnder(crashpad)
        // Für das Ticket und die CI: So sieht die Ablage auf diesem System aus.
        console.log(
          `[absturzberichte] Ordner ${JSON.stringify([...new Set(files.map(folderOf))])}, Dateien ${JSON.stringify(files)}`
        )
        for (const dump of await dumps()) expect(CRASH_REPORT_FOLDERS, `Ordner von ${dump}`).toContain(folderOf(dump))
      })
    } finally {
      // Die App ist tot; die nächsten Dateien brauchen eine laufende.
      await restartApp({ afterCrash: true })
    }
  })
})
