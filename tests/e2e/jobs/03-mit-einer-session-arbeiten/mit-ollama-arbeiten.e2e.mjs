// Job 03 „Mit einer Session arbeiten“, Use Case 11 (job.md): eine Session mit einem lokalen Modell (ollama-integration/08).
// Die App läuft mit dem Ersatz für Ollama (`MINIMAP_E2E_OLLAMA=1`, tests/e2e/build/ollama.ts): ein echter HTTP-Server auf
// einem freien Port, der die Aufzeichnungen aus `fixtures/ollama/` abspielt. Seine erste Antwort ruft `write_file` für
// `notiz.md` auf; Sessions und Layouts liegen in eigenen Dateien, die `afterEach` mit der Notiz löscht. Schreiben darf
// der Chat nur in einem Ordner ohne fremde Claude-Sessions (ADR 0024): Die Journey leert `agents.json` vorher.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, page, restartApp, test } from '../../support/harness.mjs'
import { project } from '../../support/shared.mjs'
import { agentsFile, restoreAgents } from '../../support/start-state.mjs'
import { openProject } from '../../support/session-tree.mjs'

const profile = join(e2eRoot, 'profile')
const note = join(project, 'notiz.md')
const dialog = () => byRole('dialog', 'Neue Session')
const combobox = (name) => byRole('combobox', name, dialog())
const text = (value) => page().getByText(value, { exact: true }).filter({ visible: true }).first()

test.describe('Mit einer Session arbeiten › Mit Ollama arbeiten', () => {
  test.afterEach(async () => {
    await restoreAgents()
    await restartApp()
    for (const file of ['ollama-native-sessions.json', 'ollama-layouts.json', 'ollama'])
      await rm(join(profile, file), { recursive: true, force: true })
    await rm(note, { force: true })
  })

  // 1. App mit dem Ersatz für Ollama, Nordlicht öffnen → „Mit Optionen“ bedienbar.
  // 2. „Mit Optionen“, Anbieter „Ollama“ → das erste Modell `gemma3:1b` mit „Nur Chat“ als Wort.
  // 3. Modell `qwen3:1.7b`, „Mit Dateifreigabe“, Erste Nachricht, „Starten“ → die Freigabe für `notiz.md`.
  // 4. „Einmal erlauben“ → die Antwort des Modells im Chat.
  // 5. Unter dem Eingabefeld → die Tokens des Laufs und „lokal“ statt Kosten.
  // 6. Im Projekt → `notiz.md` mit dem Inhalt aus dem Werkzeugaufruf.
  test('Nach einer Freigabe liegt die Notiz im Projekt, und der Chat nennt Tokens und „lokal“', async () => {
    await test.step('App mit dem Ersatz für Ollama, Nordlicht öffnen', async () => {
      await writeFile(agentsFile, '[]')
      await restartApp({ env: { MINIMAP_E2E_OLLAMA: '1' } })
      await openProject()
      await expect(byRole('button', 'Mit Optionen')).toBeEnabled()
    })
    await test.step('Anbieter Ollama: das erste Modell hat keine Werkzeuge', async () => {
      await byRole('button', 'Mit Optionen').click()
      await combobox('Anbieter').selectOption({ label: 'Ollama' })
      await expect(combobox('Modell')).toHaveValue('gemma3:1b')
      await expect(text('Nur Chat')).toBeVisible()
    })
    await test.step('Modell mit Werkzeugen, Dateifreigabe, Auftrag starten', async () => {
      await combobox('Modell').selectOption('qwen3:1.7b')
      // Ohne fremde Sessions ist der Ordner frei, sonst lehnte der Start die Dateifreigabe ab.
      await expect(combobox('Arbeitsordner')).not.toContainText('Belegt')
      await combobox('Berechtigungen').selectOption({ label: 'Mit Dateifreigabe' })
      await byRole('textbox', /^Erste Nachricht/).fill('Lege eine Notiz an')
      await byRole('button', /^Starten/).click()
      const card = byRole('region', 'Dateiänderung erlauben?')
      await expect(card).toBeVisible()
      await expect(card).toContainText('notiz.md')
    })
    await test.step('„Einmal erlauben“: die Antwort des Modells', async () => {
      await byRole('button', 'Einmal erlauben').click()
      await expect(text('The title of the README.md file is "Minimap".')).toBeVisible()
    })
    await test.step('Tokens des Laufs und „lokal“ unter dem Eingabefeld', async () => {
      // Beide Runden des Laufs: 146 + 182 ein, 21 + 13 aus (Ersatz und Aufzeichnung `roundtrip.json`).
      await expect(text('328 ein · 34 aus')).toBeVisible()
      await expect(text('lokal')).toBeVisible()
    })
    await test.step('Die Notiz liegt im Projekt', async () => {
      await expect.poll(() => readFile(note, 'utf8').catch(() => '')).toBe('Hallo aus Ollama\n')
    })
  })
})
