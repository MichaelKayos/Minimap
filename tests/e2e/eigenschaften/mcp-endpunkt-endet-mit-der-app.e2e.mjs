// Eigenschaft: Ist „Mit der App starten“ an, bindet der Hauptprozess den MCP-Endpunkt beim Start auf seinen Port; mit
// der App endet er immer, danach ist der Port frei (mcp-server/03). Den Start und das Beenden löst der Treiber aus,
// kein Nutzer. Echt sind `settings.json` im Profil, das Binden auf `127.0.0.1` und das Ende des Prozesses. Vorgabe,
// Start mit der App und den Schritt beim Beenden prüfen tests/unit/main/mcp-endpoint/endpoint.test.ts und
// tests/unit/main/app/mcp-endpoint-parts.test.ts.
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot, expect, restartApp, test } from '../support/harness.mjs'
import { accepts, freePort } from '../support/mcp-endpoint.mjs'
import { writeSettingsFile } from '../support/start-state.mjs'

/** Die Vorgaben der App: ab Werk aus, Port 47615. */
const defaults = { mcpEndpointAutoStart: false, mcpEndpointPort: 47615 }

test.describe('Eigenschaft › MCP-Endpunkt mit der App', () => {
  test('Mit der App gestartet nimmt der Endpunkt an; nach dem Beenden ist der Port frei', async () => {
    const port = await freePort()
    try {
      await test.step('Start mit „Mit der App starten“: auf dem Port nimmt der Hauptprozess an', async () => {
        await writeSettingsFile({ mcpEndpointAutoStart: true, mcpEndpointPort: port })
        await restartApp()
        await expect.poll(() => accepts(port)).toBe(true)
      })

      await test.step('Die App endet und startet ohne die Einstellung: der Port ist frei', async () => {
        await writeSettingsFile(defaults)
        // Das Profil beginnt mit „claude fehlt“ (fixtures.mjs). Startete die App so neu, scheiterte ihre erste
        // Abfrage der Sessions erst nach dem Ende dieses Falls und zählte zum nächsten, in dem `nordlicht()` die
        // Datei schon entfernt hat (testarchitektur/75). Darum beginnt dieser Start wie dort mit gefundenem claude.
        await rm(join(e2eRoot, 'claude-fehlt'), { force: true })
        await restartApp()
        await expect.poll(() => accepts(port)).toBe(false)
      })
    } finally {
      await writeSettingsFile(defaults)
    }
  })
})
