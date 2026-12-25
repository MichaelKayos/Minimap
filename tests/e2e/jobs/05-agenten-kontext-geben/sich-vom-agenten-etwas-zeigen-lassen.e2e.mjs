// Job 05 „Agenten Kontext geben“, Use Case 7 (job.md, agenten-zugriff/10). Der fremde Agent ist ein MCP-Client aus dem
// Testprozess (`foreign-agent.mjs`). Echt sind Endpunkt, Tor, Zugriff, die Nachricht ans Fenster, Verlauf und Vorschlag.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { host } from '../../support/driver.mjs'
import { foreignCall } from '../../support/foreign-agent.mjs'
import { byRole, expect, find, inPage, test } from '../../support/harness.mjs'
import { freePort } from '../../support/mcp-endpoint.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project, sidebarTab } from '../../support/shared.mjs'
import { setSettings } from '../../support/start-state.mjs'

const clientName = 'E2E-Zeiger'
const feature = join(project, '.scratch', 'zeigen')
const request = () => byRole('region', 'Zugriff erteilen')
const content = () => find('[aria-label="Inhalt der Datei"]')
const boardSearch = () => byRole('searchbox', 'Tickets suchen')
const board = () => byRole('region', 'Zeigen')
// ohne Namen: der Vorschlag ist eine Statusmeldung ohne eigenen Namen
const suggestion = () => find('[data-access-suggestion]')

nordlicht(({ openProject }) => {
  test.describe('Agenten Kontext geben › Sich vom Agenten etwas zeigen lassen', () => {
    let clientId

    test.beforeEach(async () => {
      await mkdir(join(feature, 'issues'), { recursive: true })
      await writeFile(join(feature, 'spec.md'), '# Zeigen\n')
      await writeFile(join(feature, 'issues', '01-eins.md'), '# 01: Eins\n\n**Status:** ready-for-agent\n')
    })

    test.afterEach(async () => {
      if (clientId) await host.clientTokens.revoke(clientId).catch(() => undefined)
      clientId = undefined
      await inPage(() => window.minimap.mcpEndpoint.stop()).catch(() => undefined)
      await setSettings({ mcpEndpointPort: 47615 }).catch(() => undefined)
      await rm(feature, { recursive: true, force: true })
    })

    test('Der Agent öffnet das Board, der Nutzer geht zurück; beim Tippen kommt nur ein Vorschlag', async () => {
      const port = await freePort()
      let token = ''
      const call = (name, input) => foreignCall(port, token, name, input)
      const openBoard = { view: 'board', feature: 'zeigen' }
      // Kurz nach einem Klick kommt nur ein Vorschlag; ruht der Nutzer, wechselt die Ansicht.
      const boardShows = () =>
        expect
          .poll(() => call('open_view', openBoard), { timeout: 15_000 })
          .toMatchObject({ isError: false, structured: { ok: true, result: { outcome: 'shown' } } })

      await test.step('Nordlicht öffnen, Endpunkt starten, README.md öffnen, Client-Token anlegen', async () => {
        await openProject()
        await setSettings({ mcpEndpointPort: port })
        expect(await inPage(() => window.minimap.mcpEndpoint.start())).toEqual({ state: 'running', port })
        await sidebarTab('explorer').click()
        await byRole('treeitem', 'README.md').click()
        await expect(content()).toContainText('Nordlicht')
        const created = await host.clientTokens.create(clientName, project)
        expect(created).toHaveProperty('token')
        if ('reason' in created) return
        token = created.token
        clientId = created.entry.clientId
      })

      await test.step('open_view: access-pending; „Erteilen“ mit der Stufe Steuern', async () => {
        expect(await call('open_view', openBoard)).toMatchObject({ structured: { reason: 'access-pending' } })
        await byRole('button', `${clientName} fragt an`).click()
        await expect(byRole('button', 'Steuern', request())).toHaveAttribute('aria-pressed', 'true')
        await byRole('button', 'Erteilen', request()).click()
        await expect(request()).toHaveCount(0)
      })

      await test.step('open_view: das Board steht da', async () => {
        await boardShows()
        await expect(board()).toBeVisible()
        await expect(suggestion()).toHaveCount(0)
      })

      await test.step('„Zurück“: wieder die Datei', async () => {
        await byRole('button', 'Zurück').click()
        await expect(content()).toContainText('Nordlicht')
      })

      await test.step('Wieder im Board, Fokus im Suchfeld, open_file: das Board bleibt, ein Vorschlag steht da', async () => {
        await boardShows()
        // Gleich nach dem Wechsel gilt ein Klick noch der Ansicht davor.
        await expect(async () => {
          await boardSearch().click()
          await expect(boardSearch()).toBeFocused({ timeout: 200 })
        }).toPass()
        expect(await call('open_file', { file: 'README.md' })).toMatchObject({
          structured: { result: { outcome: 'suggested' } }
        })
        await expect(suggestion()).toContainText(`${clientName} möchte öffnen: Datei · README.md`)
        await expect(boardSearch()).toBeFocused()
      })

      await test.step('„Öffnen“: die Datei, der Vorschlag ist weg', async () => {
        // Ein Vorschlag, der eben erst erschien, nimmt noch keinen Klick an.
        await expect(async () => {
          await byRole('button', 'Öffnen', suggestion()).click({ timeout: 500 })
          await expect(suggestion()).toHaveCount(0, { timeout: 300 })
        }).toPass()
        await expect(content()).toContainText('Nordlicht')
        await expect(suggestion()).toHaveCount(0)
      })

      await test.step('open_file außerhalb der Umgebung: outside-scope, die Datei bleibt', async () => {
        expect(await call('open_file', { file: '../fremd.md' })).toMatchObject({
          isError: true,
          structured: { reason: 'outside-scope' }
        })
        await expect(content()).toContainText('Nordlicht')
      })
    })
  })
})
