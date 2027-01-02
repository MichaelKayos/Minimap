// Eigenschaft: Ein MCP-Client über HTTP erreicht den Server „extensions“ am Endpunkt (mcp-server/04, Spec Q18). Der
// Client ist ein Agent außerhalb von Minimap, kein Nutzer: das SDK aus dem Testprozess mit dem Token aus den
// Nutzerdaten und dem Ordner in `X-Minimap-Folder`. Echt sind der Hauptprozess mit Endpunkt auf `127.0.0.1`, der
// Wächter (Token, Host), die offene Umgebung Nordlicht und der Entwicklungsordner in den Nutzerdaten (Entwicklermodus,
// erweiterungen/13): Über HTTP gilt dessen Erweiterung. Werkzeugliste, Gründe und Gurte prüfen
// tests/unit/main/adapters/extension-tools/http-server.test.ts und tests/unit/main/app/extension-tools-http.test.ts.
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { host } from '../support/driver.mjs'
import { e2eRoot, expect, inPage, test } from '../support/harness.mjs'
import { endpointToken, freePort } from '../support/mcp-endpoint.mjs'
import { nordlicht } from '../support/nordlicht.mjs'
import { trustUserExtensions } from '../support/user-extension-trust.mjs'
import { project } from '../support/shared.mjs'
import { setSettings } from '../support/start-state.mjs'

/** Eine Erweiterung in den Nutzerdaten, als Entwicklungsordner gewählt. */
const extension = join(e2eRoot, 'profile', 'extensions', 'mcp-probe')
const manifest = {
  id: 'mcp-probe',
  name: 'MCP-Probe',
  version: '1.0.0',
  minAppVersion: '0.1.0',
  renderer: 'dist/renderer.js',
  messages: { en: {} }
}

/** Ruft `extension_status` über HTTP auf, als Agent in `folder`. */
async function extensionStatus(port, folder) {
  const client = new Client({ name: 'e2e-agent', version: '1.0.0' })
  const headers = { authorization: `Bearer ${await endpointToken()}`, 'x-minimap-folder': folder }
  const url = new URL(`http://127.0.0.1:${port}/mcp/extensions`)
  await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }))
  try {
    const result = await client.callTool({ name: 'extension_status', arguments: {} })
    return { isError: result.isError === true, structured: result.structuredContent }
  } finally {
    await client.close()
  }
}

nordlicht(({ openProject }) => {
  test.describe('Eigenschaft › Werkzeuge „extensions“ über HTTP', () => {
    test.afterEach(async () => {
      await inPage(() => window.minimap.mcpEndpoint.stop()).catch(() => undefined)
      // Die Erweiterungs-Entwicklung wieder aus, wie frisch (erweiterungen/32).
      await inPage(() => window.minimap.app.switchPlugin({ id: 'extension-development', action: 'disable' })).catch(
        () => undefined
      )
      await setSettings({ mcpEndpointPort: 47615 }).catch(() => undefined)
      await rm(extension, { recursive: true, force: true })
    })

    test('Ein Client mit Token und Ordner bekommt den Zustand der Erweiterung, mit einem nicht offenen Ordner folder-not-open', async () => {
      const port = await freePort()

      await test.step('Nordlicht offen, Entwicklermodus mit einer Erweiterung, Endpunkt läuft', async () => {
        await mkdir(join(extension, 'dist'), { recursive: true })
        await writeFile(join(extension, 'extension.json'), JSON.stringify(manifest))
        await writeFile(join(extension, 'dist', 'renderer.js'), 'export default {}')
        await trustUserExtensions()
        await openProject()
        // Den Entwicklermodus gibt es mit der Erweiterungs-Entwicklung, standardmäßig aus (erweiterungen/32).
        expect(
          await inPage(() => window.minimap.app.switchPlugin({ id: 'extension-development', action: 'enable' }))
        ).toBe(true)
        const chooseFolder = await host.mockDialog('chooseFolder')
        try {
          await chooseFolder.resolveWith(extension)
          // Der gewählte Ordner, wie das System ihn nennt (unter macOS etwa mit /private davor).
          expect(await inPage(() => window.minimap.extensionDevelopment.chooseFolder())).toHaveProperty('folder')
        } finally {
          await chooseFolder.restore()
        }
        await setSettings({ mcpEndpointPort: port })
        expect(await inPage(() => window.minimap.mcpEndpoint.start())).toEqual({ state: 'running', port })
      })

      await test.step('extension_status aus Nordlicht: der Zustand der Erweiterung', async () => {
        const answer = await extensionStatus(port, project)
        expect(answer.isError).toBe(false)
        expect(answer.structured).toMatchObject({ id: 'mcp-probe', place: 'user' })
      })

      await test.step('extension_status aus einem Ordner, der nicht offen ist: folder-not-open', async () => {
        expect(await extensionStatus(port, e2eRoot)).toEqual({
          isError: true,
          structured: { reason: 'folder-not-open' }
        })
      })
    })
  })
})
