// Job 16 „Minimap einstellen“, Use Case 9 (job.md, mcp-server/08): die eigenen Einträge in `.mcp.json` unter
// *Im Projekt* der Gruppe „MCP-Server“ einrichten und wieder entfernen, jedes Mal erst nach dem Diff. Echt sind der
// Hauptprozess, der die Datei im Ordner der Umgebung liest und atomar schreibt, die Umgebung des Fensters als Ordner
// und der Diff aus dem Hauptprozess. Byte für Byte, abweichende Einträge, `file-changed` und `file-invalid` prüfen
// tests/unit/main/mcp-endpoint/project/mcp-json.test.ts und setup.test.ts; Dialog und Abbrechen
// tests/unit/renderer/src/components/mcp-server/McpProject.test.ts.
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import { group, outlineEntry, settingsButton, useStartState } from './ausgangslage.mjs'

const file = join(project, '.mcp.json')
/** Unter „Im Projekt“ der Gruppe „MCP-Server“ der Block von `.mcp.json` (darunter stehen auch Codex und Gemini CLI). */
const section = () => byRole('group', '.mcp.json', byRole('region', 'Im Projekt', group('MCP-Server')))
/** Die Zustände der beiden eigenen Einträge als Wörter, in der Reihenfolge der Anzeige. */
const states = () => section().getByRole('listitem')
const entry = (server) => ({
  type: 'http',
  url: `http://127.0.0.1:\${MINIMAP_MCP_PORT:-47615}/mcp/${server}`,
  headers: { Authorization: 'Bearer ${MINIMAP_MCP_TOKEN}', 'X-Minimap-Folder': '${PWD}' }
})

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Den MCP-Eintrag im Projekt einrichten und entfernen', () => {
    useStartState()
    test.afterEach(async () => {
      await rm(file, { force: true })
    })

    // 1. Umgebung Nordlicht öffnen, „Einstellungen“, „MCP-Server“ → unter „Im Projekt“ steht „.mcp.json“ mit „Datei fehlt“, beide Einträge „nicht eingerichtet“.
    // 2. „Einrichten …“ → der Diff „„.mcp.json“ anlegen?“; „Einrichten“ → beide „eingerichtet“, `.mcp.json` enthält genau die beiden Einträge.
    // 3. „Entfernen …“ → der Diff; „Entfernen“ → beide „nicht eingerichtet“, `.mcp.json` bleibt mit leerem `mcpServers`.
    test('Eingerichtet nach dem Diff steht der Eintrag in .mcp.json, entfernt bleibt ein leeres mcpServers', async () => {
      await rm(file, { force: true })

      await test.step('Im Projekt: nicht eingerichtet', async () => {
        await openProject()
        await settingsButton().click()
        await outlineEntry('MCP-Server').click()
        await expect(section()).toContainText('Datei fehlt')
        await expect(states()).toHaveText([
          /minimap-extensions\s*nicht eingerichtet/,
          /minimap-inbox\s*nicht eingerichtet/
        ])
      })

      await test.step('„Einrichten …“, Diff bestätigen: eingerichtet', async () => {
        await byRole('button', 'Einrichten …', section()).click()
        const dialog = byRole('alertdialog', '„.mcp.json“ anlegen?')
        await expect(dialog).toContainText('"X-Minimap-Folder": "${PWD}"')
        await byRole('button', 'Einrichten', dialog).click()
        await expect(states()).toHaveText([/minimap-extensions\s*eingerichtet/, /minimap-inbox\s*eingerichtet/])
        const written = JSON.parse(await readFile(file, 'utf8'))
        expect(written).toEqual({
          mcpServers: { 'minimap-extensions': entry('extensions'), 'minimap-inbox': entry('inbox') }
        })
      })

      await test.step('„Entfernen …“, Diff bestätigen: nicht eingerichtet, die Datei bleibt', async () => {
        await byRole('button', 'Entfernen …', section()).click()
        const dialog = byRole('alertdialog', 'Einträge aus „.mcp.json“ entfernen?')
        await byRole('button', 'Entfernen', dialog).click()
        await expect(states()).toHaveText([
          /minimap-extensions\s*nicht eingerichtet/,
          /minimap-inbox\s*nicht eingerichtet/
        ])
        expect(await readFile(file, 'utf8')).toBe('{\n  "mcpServers": {}\n}\n')
      })
    })
  })
})
