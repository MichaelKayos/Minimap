// Ticket 57: Rechtevorschläge pro Rolle über die echte lokale Werkzeugstrecke (Zusammenbau, Pipe, Datei für
// --mcp-config, MCP-Prozess als Kindprozess) und den App-Rahmen. Der Nutzer schlägt Lese- und Schreibzugriff vor und
// bestätigt; das Ereignis trägt nur diesen Vorschlag. Die tatsächlichen Rechte (Freigaben und Einstellungen aus
// Ticket 10 in den App-Daten) und die Konfiguration des Providers (Datei für --mcp-config, `.mcp.json` und
// `.claude/` im Projekt) bleiben Byte für Byte, wie sie waren.
import access from '@fixtures/agent-driven-interactions/quick/access.json'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { eventIdFrom } from '@src/shared/interactions/ids'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { bundleServer, removeServer } from '../../../interaction-mcp/server-bundle.testutil'
import { interactionId, startApp, type App } from './parts.testutil'

const session = sid('cccccccc-5757-4757-8757-575757575757')
/** Ein Test startet einen echten Kindprozess; die Frist liegt darüber. */
const PROCESS = 30_000

let app: App
beforeAll(async () => {
  await bundleServer()
}, 60_000)
afterAll(() => removeServer())
afterEach(async () => {
  await app.dispose()
})

/** Jede Datei unter `root` mit Inhalt; Ordner als Eintrag ohne Inhalt. */
function tree(root: string): Record<string, string> {
  const files: Record<string, string> = {}
  const walk = (folder: string) => {
    for (const name of readdirSync(folder).sort()) {
      const path = join(folder, name)
      const key = relative(root, path).replaceAll('\\', '/')
      if (statSync(path).isDirectory()) {
        files[`${key}/`] = ''
        walk(path)
      } else files[key] = readFileSync(path, 'base64')
    }
  }
  walk(root)
  return files
}

describe('access über die Werkzeugstrecke', () => {
  it(
    'sendet nur den bestätigten Vorschlag und lässt Rechte und Provider-Konfiguration unverändert',
    async () => {
      app = await startApp()
      const project = app.projects.eins
      // Konfiguration des Providers im Projekt, wie ein Nutzer sie hätte; Minimap darf sie nicht anfassen.
      mkdirSync(join(project, '.claude'))
      writeFileSync(join(project, '.claude', 'settings.json'), '{"permissions":{"allow":["Read"]}}\n')
      writeFileSync(join(project, '.mcp.json'), '{"mcpServers":{}}\n')
      const agent = await app.session(project, session, 'lauf-57')
      const before = {
        userData: tree(app.userData),
        project: tree(project)
      }

      const created = await agent.call('create_interaction', access.example)
      expect(created.isError).toBe(false)
      const id = interactionId(created)
      const window = fakePage(1)
      const levels = access.answer.grants.map((grant) => grant.access)
      // Entwürfe bleiben lokal: Sie erzeugen kein Ereignis.
      for (const index of levels.keys()) {
        const value = levels.map((entry, at) => (at <= index ? entry : 'none'))
        expect(app.frame.select(window, id, { version: 1, leafId: 'grants', value })).toMatchObject({
          values: { grants: value }
        })
      }
      expect(app.frame.select(window, id, { version: 1, leafId: 'reason', value: access.answer.reason })).toMatchObject(
        { values: { reason: access.answer.reason } }
      )
      expect(app.controller.book().interactions[id]?.events).toEqual([])
      const values = { grants: levels, reason: access.answer.reason }
      const sent = app.frame.send(window, id, { action: 'send', version: 1, eventId: eventIdFrom('s57')!, values })
      expect(sent).toMatchObject({ state: 'answered' })

      const read = await agent.call('wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 5_000 })
      expect(read.structured).toMatchObject({ state: 'answered', event: { kind: 'answer', payload: access.answer } })
      expect(app.controller.book().interactions[id]?.events.map((event) => event.payload)).toEqual([access.answer])
      expect(app.controller.book().interactions[id]?.content).toEqual(access.example.content)

      // Was Minimap selbst speichert (Interaktionen und Lieferaufträge), darf sich ändern; alles andere nicht.
      const own = (files: Record<string, string>) =>
        Object.fromEntries(Object.entries(files).filter(([key]) => !key.startsWith('interactions')))
      expect(own(tree(app.userData))).toEqual(own(before.userData))
      expect(Object.keys(tree(app.userData))).toContain('interaction-settings.json')
      expect(tree(project)).toEqual(before.project)
      expect(app.errors).toEqual([])
    },
    PROCESS
  )
})
