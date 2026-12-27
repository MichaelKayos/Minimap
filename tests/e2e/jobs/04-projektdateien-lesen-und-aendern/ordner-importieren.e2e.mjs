// Job 04, Use Case 8. Nur die Systemauswahl und die Git-Antworten sind ersetzt.
import { mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { host } from '../../support/driver.mjs'
import { byRole, e2eRoot, expect, find, restartApp, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { inProject, onDisk, read, useStartState } from './ausgangslage.mjs'

const action = (name) => find(`[data-import="${name}"]`)
const entry = (name) => find(`[data-target="material/${name}"]`)
const files = { 'text.md': 'Ausgabe', 'neu.md': 'Entwurf', '.env': 'Beispiel', 'bericht.log': 'Diagnose' }
const prefix = ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.quotePath=false']
// Die vier Pfade können je nach Dateisystem in beliebiger Reihenfolge eintreffen.
const paths = ['--', '*', '*', '*', '*']
const answers = [
  { args: [...prefix, '--literal-pathspecs', 'ls-files', '--cached', '-z', ...paths], stdout: 'material/text.md\0' },
  { args: [...prefix, 'check-ignore', ...paths], stdout: './material/bericht.log\n' }
]

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Projektdateien lesen und ändern › Ordner importieren', () => {
    const { make, track, releaseAfter } = useStartState()

    // 1. Ordner wählen und Vorschau prüfen. Das Geheimnis bleibt abgewählt.
    // 2. Den Konflikt lösen und den Import im Verlauf prüfen.
    // 3. Eine Datei lokal ändern und die App neu starten. Der Verlauf bleibt erhalten.
    // 4. Rückgängig machen. Original und lokale Änderung bleiben bestehen.
    test('Nach dem Neustart stellt Rückgängig das Original wieder her und bewahrt die lokale Änderung', async () => {
      const source = await realpath(await mkdtemp(join(e2eRoot, 'import-')))
      releaseAfter(() => rm(source, { recursive: true, force: true }))
      for (const [name, text] of Object.entries(files)) await writeFile(join(source, name), text)
      const git = join(e2eRoot, 'git-antworten.json')
      releaseAfter(() => rm(git, { force: true }))
      await writeFile(git, JSON.stringify(answers))
      // Erst auf der frischen Startseite ist die Datenbank unter Windows geschlossen.
      // Der Hinweis auf die geschützte lokale Änderung gehört nur zu diesem Fall.
      releaseAfter(async () => {
        await restartApp()
        await rm(join(e2eRoot, 'profile', 'outside-file-sync'), { recursive: true, force: true })
      })
      track('material')
      await make('material/text.md', 'Original')

      await test.step('Inhalt des externen Ordners im Ziel material prüfen', async () => {
        await openProject()
        await byRole('button', 'Import & Sync').click()
        const dialog = await host.mockDialog('chooseImport')
        try {
          await dialog.resolveWith([source])
          await action('folders').click()
          await expect(action('preview')).toBeEnabled()
        } finally {
          await dialog.restore()
        }
        await action('target').fill('material')
        await action('contents').check()
        await action('preview').click()
        await expect(entry('.env')).toContainText('Sensibel')
        await expect(byRole('checkbox', 'material/.env')).not.toBeChecked()
        await expect(entry('bericht.log')).toContainText('Ignoriert')
        await expect(action('start')).toBeDisabled()
        expect(await read('material/text.md')).toBe('Original')
      })

      await test.step('Überschreiben wählen und das Ergebnis im Verlauf öffnen', async () => {
        await find('select', entry('text.md')).selectOption('overwrite')
        await action('start').click()
        await action('history').click()
        await expect(find('[data-run-status="complete"]')).toBeVisible()
        expect(await read('material/text.md')).toBe(files['text.md'])
        expect(await read('material/neu.md')).toBe(files['neu.md'])
        expect(await read('material/bericht.log')).toBe(files['bericht.log'])
        expect(await onDisk('material/.env')).toBe(false)
      })

      await test.step('Lokal weiterarbeiten und nach Neustart den Verlauf öffnen', async () => {
        await writeFile(inProject('material/neu.md'), 'Lokale Fassung')
        await restartAndOpenProject()
        await byRole('button', 'Import & Sync').click()
        await action('history').click()
        await expect(action('undo')).toBeEnabled()
      })

      await test.step('Import zurücknehmen und die unveränderte Quelle prüfen', async () => {
        await action('undo').click()
        await action('confirm-undo').click()
        await expect.poll(() => read('material/text.md')).toBe('Original')
        await expect.poll(() => onDisk('material/bericht.log')).toBe(false)
        expect(await read('material/neu.md')).toBe('Lokale Fassung')
        for (const [name, text] of Object.entries(files)) expect(await readFile(join(source, name), 'utf8')).toBe(text)
      })
    })
  })
})
