// Job 16 „Minimap einstellen“, Use Case 5 (job.md, erweiterungen/36, Kriterium 2): Die App-Vorschau eines Chats gehört
// zum Kern (Gäste und Chat-Vorschau unter `src/main/chat-preview/`, erweiterungen/30), nicht zum Design-Studio. Echt
// sind der Schalter in `settings.json` über einen Neustart, der Chat mit dem Ersatz für Ollama
// (`MINIMAP_E2E_OLLAMA=1`, tests/e2e/build/ollama.ts, Weg wie in
// tests/e2e/jobs/03-mit-einer-session-arbeiten/mit-ollama-arbeiten.e2e.mjs), die Freigabe der Herkunft im Hauptprozess
// und der Gast als eigene WebContents, der einen lokalen HTTP-Server der Journey lädt.
import { createServer } from 'node:http'
import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, page, restartApp, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { openProject } from '../../support/session-tree.mjs'
import { project } from '../../support/shared.mjs'
import { agentsFile, restoreAgents, writeSettingsFile } from '../../support/start-state.mjs'
import { useStartState } from './ausgangslage.mjs'

const profile = join(e2eRoot, 'profile')
const note = join(project, 'notiz.md')
const title = 'Vorschau ohne Studio'
const newSession = () => byRole('dialog', 'Neue Session')
const combobox = (name) => byRole('combobox', name, newSession())
const text = (value) => page().getByText(value, { exact: true }).filter({ visible: true }).first()
/** Der Bereich „Studio“ im Ribbon; sein Name trägt den Zähler. */
const studioArea = () => byRole('button', /^Studio(,|$)/, byRole('navigation', 'Bereiche'))
const preview = () => byRole('dialog', 'App-Vorschau')

/**
 * Ein lokaler HTTP-Server mit einer Seite, deren Titel die Journey im Gast liest.
 * @returns {Promise<{ origin: string, close(): Promise<void> }>}
 */
function startPage() {
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(
      `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head><body>${title}</body></html>`
    )
  })
  return new Promise((ready) =>
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      ready({
        origin: `http://127.0.0.1:${port}`,
        close: () => /** @type {Promise<void>} */ (new Promise((done) => server.close(() => done(undefined))))
      })
    })
  )
}

/** Der Gast, der `origin` geladen hat, sobald es ihn gibt; sonst `undefined`. */
async function guestAt(origin) {
  const guests = await host.browser.guests()
  return guests.find((guest) => guest.url.startsWith(origin))
}

test.describe('Minimap einstellen › Die App-Vorschau ohne Design-Studio', () => {
  useStartState()
  /** @type {{ origin: string, close(): Promise<void> } | undefined} */
  let server
  test.afterEach(async () => {
    await server?.close()
    server = undefined
    await restoreAgents()
    await writeSettingsFile({ pluginSwitches: {} })
    await restartApp()
    for (const file of ['ollama-native-sessions.json', 'ollama-layouts.json', 'ollama'])
      await rm(join(profile, file), { recursive: true, force: true })
    await rm(note, { force: true })
  })

  // 1. Das Design-Studio in den Einstellungen aus, App mit dem Ersatz für Ollama, Nordlicht öffnen → „Studio“ fehlt
  //    im Ribbon.
  // 2. „Mit Optionen“, Ollama, `qwen3:1.7b`, „Nur lesen“, Erste Nachricht, „Starten“ → die Antwort des Modells im Chat.
  // 3. „Weitere Aktionen“, „App-Vorschau“ → der Dialog „App-Vorschau“ mit dem Feld „Lokale Adresse“.
  // 4. Die Adresse eines lokalen Servers, „Vorschau öffnen“ → ein Gast lädt die Seite, ihr Titel ist „Vorschau ohne
  //    Studio“.
  test('Mit abgeschaltetem Design-Studio lädt die App-Vorschau eines Chats die lokale Seite', async () => {
    await test.step('Studio aus, App mit dem Ersatz für Ollama, Nordlicht öffnen', async () => {
      server = await startPage()
      await writeFile(agentsFile, '[]')
      await writeSettingsFile({ pluginSwitches: { 'design-studio': 'off' } })
      await restartApp({ env: { MINIMAP_E2E_OLLAMA: '1' } })
      await openProject()
      await expect(byRole('button', 'Mit Optionen')).toBeEnabled()
      await expect(studioArea()).toHaveCount(0)
    })

    await test.step('Ein Chat mit Ollama antwortet', async () => {
      await byRole('button', 'Mit Optionen').click()
      await combobox('Anbieter').selectOption({ label: 'Ollama' })
      await combobox('Modell').selectOption('qwen3:1.7b')
      await combobox('Berechtigungen').selectOption({ label: 'Nur lesen' })
      await byRole('textbox', /^Erste Nachricht/).fill('Lege eine Notiz an')
      await byRole('button', /^Starten/).click()
      await expect(text('The title of the README.md file is "Minimap".')).toBeVisible()
    })

    await test.step('„Weitere Aktionen“, „App-Vorschau“', async () => {
      await byRole('button', 'Weitere Aktionen').click()
      await byRole('menuitem', 'App-Vorschau').click()
      await expect(byRole('textbox', 'Lokale Adresse', preview())).toBeVisible()
    })

    await test.step('Die lokale Adresse öffnen: Der Gast lädt die Seite', async () => {
      const origin = server?.origin ?? ''
      await byRole('textbox', 'Lokale Adresse', preview()).fill(`${origin}/`)
      await byRole('button', 'Vorschau öffnen', preview()).click()
      await expect.poll(() => guestAt(origin).then((guest) => guest?.id)).toBeDefined()
      const guest = await guestAt(origin)
      await expect.poll(() => host.browser.run(guest?.id ?? origin, 'document.title')).toBe(title)
    })
  })
})
