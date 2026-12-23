// Job 05 „Agenten Kontext geben“, Use Case 6 (job.md, agenten-zugriff/08). Der fremde Agent ist ein MCP-Client aus
// dem Testprozess (SDK) mit dem Token des Endpunkts und einem benannten Client-Token; das Client-Token legt der
// Treiber an (`host.clientTokens`), bis die Oberfläche es kann (15b). Echt sind Endpunkt, Server `minimap`, Tor,
// Register der Zugriffe, die Anfrage mit Statusleiste im Fenster und Zeile und Auswahl der offenen Datei.
// Den Blick (`view_capture`) ergänzt Ticket 09.
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { host } from '../../support/driver.mjs'
import { byRole, expect, find, inPage, test } from '../../support/harness.mjs'
import { endpointToken, freePort } from '../../support/mcp-endpoint.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project, sidebarTab } from '../../support/shared.mjs'
import { setSettings } from '../../support/start-state.mjs'

const clientName = 'E2E-Client'
// ohne Namen: die Leiste des Zugriffs hat nur Knöpfe mit wechselndem Text
const accessStatus = () => find('[data-access-status]')
const request = () => byRole('region', 'Zugriff erteilen')

/** Ruft `view_show` über HTTP auf, als fremder Client mit seinem Client-Token. */
async function viewShow(port, clientToken) {
  const client = new Client({ name: 'e2e-codex', version: '1.0.0' })
  const headers = { authorization: `Bearer ${await endpointToken()}`, 'x-minimap-client': clientToken }
  const url = new URL(`http://127.0.0.1:${port}/mcp/minimap`)
  await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }))
  try {
    const result = await client.callTool({ name: 'view_show', arguments: {} })
    return { isError: result.isError === true, structured: result.structuredContent }
  } finally {
    await client.close()
  }
}

nordlicht(({ openProject }) => {
  test.describe('Agenten Kontext geben › Ansicht an einen fremden Agenten geben', () => {
    /** Je Journey ein neuer Client: Ein beendeter Zugriff bleibt beendet, solange die App läuft. */
    let clientId

    test.afterEach(async () => {
      if (clientId) await host.clientTokens.revoke(clientId).catch(() => undefined)
      clientId = undefined
      await inPage(() => window.minimap.mcpEndpoint.stop()).catch(() => undefined)
      await setSettings({ mcpEndpointPort: 47615 }).catch(() => undefined)
    })

    test('Ein fremder Client liest nach der Erteilung Datei und Zeile, nach dem Beenden access-revoked', async () => {
      const port = await freePort()
      let token = ''

      await test.step('Nordlicht öffnen, Endpunkt starten, README.md öffnen', async () => {
        await openProject()
        await setSettings({ mcpEndpointPort: port })
        expect(await inPage(() => window.minimap.mcpEndpoint.start())).toEqual({ state: 'running', port })
        await sidebarTab('explorer').click()
        await byRole('treeitem', 'README.md').click()
        await expect(find('[aria-label="Inhalt der Datei"]')).toContainText('Nordlicht')
      })

      await test.step('Client-Token „E2E-Client“ für Nordlicht anlegen', async () => {
        const created = await host.clientTokens.create(clientName, project)
        expect(created).toHaveProperty('token')
        if ('reason' in created) return
        token = created.token
        clientId = created.entry.clientId
      })

      await test.step('view_show: access-pending, im Fenster fragt der Client an', async () => {
        expect(await viewShow(port, token)).toEqual({
          isError: true,
          structured: { apiVersion: '1.1', ok: false, reason: 'access-pending' }
        })
        await expect(accessStatus()).toContainText(`${clientName} fragt an`)
      })

      await test.step('Anfrage öffnen und „Erteilen“: der Client liest mit', async () => {
        await byRole('button', `${clientName} fragt an`, accessStatus()).click()
        await expect(request()).toContainText(clientName)
        await expect(request()).toContainText('Ansicht')
        await byRole('button', 'Erteilen', request()).click()
        await expect(request()).toHaveCount(0)
        await expect(accessStatus()).toContainText(`${clientName} liest mit`)
      })

      await test.step('view_show: die Datei README.md, als Verweis mit Text', async () => {
        const answer = await viewShow(port, token)
        expect(answer.isError).toBe(false)
        expect(answer.structured).toMatchObject({
          ok: true,
          result: { subject: { kind: 'file', entry: 'README.md' }, visibility: 'shown' }
        })
        expect(answer.structured).toHaveProperty('result.text', expect.stringContaining('Datei · README.md'))
      })

      await test.step('Überschrift bis Absatz markieren: view_show nennt Zeile und Auswahl, nie den Text', async () => {
        await inPage(() => {
          const article = document.querySelector('article[data-profile="file"]')
          const heading = article.querySelector('h1').firstChild
          const paragraph = article.querySelector('p[data-source-block]').firstChild
          document.getSelection().setBaseAndExtent(heading, 0, paragraph, paragraph.length)
        })
        await expect(async () => {
          const answer = await viewShow(port, token)
          expect(answer.structured).toMatchObject({
            ok: true,
            result: { subject: { kind: 'file', entry: 'README.md', line: 1, selection: { from: 1, to: 3 } } }
          })
          expect(answer.structured).toHaveProperty('result.text', expect.stringContaining('Auswahl Zeile 1–3'))
          expect(JSON.stringify(answer.structured)).not.toContain('Beispielprojekt')
        }).toPass()
      })

      await test.step('Statusleiste öffnen: die Liste nennt den Client mit „Beenden“', async () => {
        await byRole('button', `Zugriff · ${clientName} liest mit`, accessStatus()).click()
        await expect(byRole('region', 'Zugriff')).toContainText(clientName)
        await expect(byRole('button', 'Beenden', byRole('region', 'Zugriff'))).toBeVisible()
      })

      await test.step('„Einstellungen“: dieselbe Liste unter Zugriff, dort „Beenden“: kein Zugriff mehr', async () => {
        await byRole('button', 'Einstellungen', byRole('region', 'Zugriff')).click()
        const settings = find('[data-section="access"]')
        await expect(settings).toContainText(clientName)
        await byRole('button', 'Beenden', settings).click()
        await expect(settings).toContainText('Kein Zugriff')
      })

      await test.step('view_show: access-revoked', async () => {
        expect(await viewShow(port, token)).toEqual({
          isError: true,
          structured: { apiVersion: '1.1', ok: false, reason: 'access-revoked' }
        })
      })
    })
  })
})
