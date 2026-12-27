// Job 14 „Abläufe für Agenten entwerfen“, Use Case 7 (job.md, workflows/78). Der Agent ist ein MCP-Client aus dem
// Testprozess mit einem benannten Client-Token, das der Treiber anlegt (`host.clientTokens`). Echt sind Endpunkt,
// Server `minimap`, die Anfrage im Fenster, der Vorschlag und das Einschalten.
import { host } from '../../support/driver.mjs'
import { byRole, expect, find, inPage, test } from '../../support/harness.mjs'
import { callAsClient, freePort } from '../../support/mcp-endpoint.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import { setSettings } from '../../support/start-state.mjs'
import {
  activations,
  openWorkflows,
  publishedFiles,
  readWorkflow,
  useActivations,
  useStartState
} from './ausgangslage.mjs'

const clientName = 'E2E-Agent'
const autopilot = 'E2E Abnahme'
const access = () => byRole('region', 'Zugriff erteilen')
const dialog = () => byRole('dialog', 'Autopilot einrichten')
const list = () => byRole('list', 'Autopiloten')
const row = () => byRole('button', /^E2E Abnahme /, list())

nordlicht(({ openProject }) => {
  test.describe('Abläufe für Agenten entwerfen › Vorschlag einschalten', () => {
    useStartState()
    useActivations()
    let clientId

    test.afterEach(async () => {
      if (clientId) await host.clientTokens.revoke(clientId).catch(() => undefined)
      clientId = undefined
      await inPage(() => window.minimap.mcpEndpoint.stop()).catch(() => undefined)
      await setSettings({ mcpEndpointPort: 47615 }).catch(() => undefined)
    })

    // 1. Nordlicht öffnen, Endpunkt starten, Client-Token „E2E-Agent“; der Agent schlägt vor → er fragt an.
    // 2. „Erteilen“, der Agent schlägt „E2E Abnahme“ aus der Vorlage „Umsetzen“ vor → nichts ist aktiviert.
    // 3. Workflows, „Autopiloten“ → „Vorschlag von E2E-Agent“ in der Liste, keine Datei im Projekt.
    // 4. „Prüfen“ → der Dialog zeigt Agent und Rechte. „Einschalten“ → die Zeile wartet, eine Aktivierung.
    test('Der Vorschlag eines Agenten wirkt erst, nachdem ein Mensch ihn eingeschaltet hat', async () => {
      const port = await freePort()
      let token = ''
      const propose = async () =>
        callAsClient(port, token, 'autopilots_propose', { name: autopilot, template: await templateId() })
      const templateId = async () => {
        const answer = await callAsClient(port, token, 'autopilots_list')
        const { result } = /** @type {{ result?: { templates: { id: string, name: string }[] } }} */ (answer.structured)
        return result?.templates.find(({ name }) => name === 'Umsetzen')?.id ?? 'unbekannt'
      }

      await test.step('Der Agent fragt an', async () => {
        await openProject()
        await setSettings({ mcpEndpointPort: port })
        expect(await inPage(() => window.minimap.mcpEndpoint.start())).toEqual({ state: 'running', port })
        const created = await host.clientTokens.create(clientName, project)
        expect(created).toHaveProperty('token')
        if ('reason' in created) return
        token = created.token
        clientId = created.entry.clientId
        expect((await propose()).structured).toMatchObject({ ok: false, reason: 'access-pending' })
      })

      await test.step('„Erteilen“ → er schlägt vor, nichts ist aktiviert', async () => {
        await byRole('button', `${clientName} fragt an`, find('[data-access-status]')).click()
        await byRole('button', 'Erteilen', access()).click()
        await expect(access()).toHaveCount(0)
        expect((await propose()).structured).toMatchObject({ ok: true })
        expect(await activations()).toEqual([])
      })

      await test.step('Reiter „Autopiloten“ → der Vorschlag mit dem Namen des Agenten, keine Datei', async () => {
        await openWorkflows()
        await byRole('button', 'Autopiloten', find('main')).click()
        await expect(row()).toContainText(`Vorschlag von ${clientName}`)
        expect(await publishedFiles()).toEqual([])
      })

      await test.step('„Prüfen“, „Einschalten“ → die Zeile wartet, Fassung im Projekt, eine Aktivierung', async () => {
        await byRole('button', `${autopilot} prüfen`).click()
        await expect(dialog()).toContainText(`Vorschlag von ${clientName}`)
        await expect(dialog()).toContainText('Auf GitHub mit deinem Login schreiben')
        await byRole('button', 'Einschalten', dialog()).click()
        await expect(dialog()).not.toBeAttached()
        await expect(row()).toContainText('wartet')
        expect(await readWorkflow(`${autopilot}.bpmn`)).toContain('pull-requests.label-added')
        expect(await publishedFiles()).toHaveLength(1)
        expect((await activations()).map(({ status }) => status)).toEqual(['active'])
      })
    })
  })
})
