/**
 * Die Regeln der Antworten der Werkzeuge „extensions“ im Kern (erweiterungen/17, Q35, Q36; geteilt in erweiterungen/32):
 * `extension_status` und `reload_extension` nur im Entwicklungsordner, über Liste und Aufsicht des Erweiterungs-Hosts;
 * Ereignisse und `events_since` ohne. Grants, Pipe und Token prüft der Test der Erweiterungs-Entwicklung
 * (`extension-development/tools-gateway.test.ts`). Vertrauen setzen die Antworten nie.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath, eventIdOf, type AbsolutePath } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import type { UserExtension } from '@src/shared/extension-api/discover'
import type { ExtensionManifest } from '@src/shared/extension-api/manifest'
import * as v from 'valibot'
import { eventsSinceInput, type EventsSinceQuery } from '@src/shared/extension-tools/events-since'
import type { GatewayRequest } from '@src/shared/extension-tools/tools'
import { createExtensionToolAnswers, type StoredGrant } from '@src/main/ipc/plugins/extension-tool-answers'
import { pluginEventCatalog } from '@src/main/ipc/plugins/plugin-events'
import { memoryJournal } from '@tests/fakes/event-journal'

const environment = absolutePath('/projekt')
/** Der Entwicklungsordner: genau der Ordner der einen Erweiterung (erweiterungen/13). */
const zaehler = absolutePath('/projekt/.minimap/extensions/zaehler')
const extensionFolder = '/projekt/.minimap/extensions/zaehler'

const manifest = {
  id: 'zaehler',
  name: 'Zähler',
  version: '0.1.0',
  minAppVersion: '0.1.0',
  contributes: { commands: {}, pages: {}, paneKinds: {}, ribbonAreas: {} },
  activation: { events: [] },
  uses: [],
  capabilities: [],
  settings: {},
  events: { gezaehlt: { title: 'counted', payload: { art: { type: 'choice', options: ['ticket'] } } } },
  intercepts: {},
  messages: { en: { counted: 'Counted' } }
} as ExtensionManifest

const grantOf = (id: string, place: 'folder' | 'user' = 'folder'): StoredGrant => ({
  environment,
  target: { id, place }
})

function setup(options: { development?: AbsolutePath; listed?: UserExtension[]; grant?: StoredGrant } = {}) {
  const listed: UserExtension[] = options.listed ?? [{ id: 'zaehler', place: 'folder', state: { kind: 'ready' } }]
  const list = vi.fn(async (_environment?: AbsolutePath) => listed)
  const refresh = vi.fn(async () => {})
  const forget = vi.fn()
  const reloaded = vi.fn()
  const tools = createExtensionToolAnswers({
    userFolder: absolutePath('/daten/extensions'),
    extensions: { list, readyManifests: () => [manifest] },
    supervisor: { failures: () => new Map([['kaputt', 'crashed' as const]]), refresh, forget },
    developmentFolder: () => options.development,
    reloaded,
    platform: 'posix'
  })
  const grant = options.grant ?? grantOf('zaehler')
  /** Eine Frage einer Session mit Grant, wie sie das Gateway der Erweiterungs-Entwicklung weiterreicht. */
  const ask = async (message: { op: GatewayRequest['op']; since?: EventsSinceQuery }) =>
    tools.answer(grant, message.op, message.since)
  return { tools, list, refresh, forget, reloaded, ask }
}

describe('Ordner und Schlüssel eines Grants (erweiterungen/17)', () => {
  it('der Ordner im Repo oder in den Nutzerdaten', () => {
    const { tools } = setup()
    expect(tools.folderOf(grantOf('zaehler'))).toBe(extensionFolder)
    expect(tools.folderOf(grantOf('zaehler', 'user'))).toBe('/daten/extensions/zaehler')
  })

  it('setzt den Ordner nach den Pfadregeln von platform zusammen, nicht nach denen des Rechners (Windows)', () => {
    const tools = createExtensionToolAnswers({
      userFolder: absolutePath('C:\\Daten\\extensions'),
      extensions: { list: async () => [], readyManifests: () => [] },
      supervisor: { failures: () => new Map(), refresh: async () => {}, forget: () => {} },
      developmentFolder: () => undefined,
      platform: 'win32'
    })
    const grant = { environment: absolutePath('C:\\projekt'), target: { id: 'zaehler', place: 'user' } } as const
    expect(tools.folderOf(grant)).toBe('C:\\Daten\\extensions\\zaehler')
  })

  it('ein fester Schlüssel je Grant, verschieden je Ort', () => {
    const { tools } = setup()
    expect(tools.keyOf(grantOf('zaehler'))).toMatch(/^ext-[a-f0-9]{32}$/)
    expect(tools.keyOf(grantOf('zaehler'))).toBe(tools.keyOf(grantOf('zaehler')))
    expect(tools.keyOf(grantOf('zaehler'))).not.toBe(tools.keyOf(grantOf('zaehler', 'user')))
  })
})

describe('Fragen mit Grant (erweiterungen/17)', () => {
  it('ohne Anbieter von trust-exemption (Erweiterungs-Entwicklung aus) heißen Status und Neuladen switched-off', async () => {
    const tools = createExtensionToolAnswers({
      userFolder: absolutePath('/daten/extensions'),
      extensions: { list: async () => [], readyManifests: () => [] },
      supervisor: { failures: () => new Map(), refresh: async () => {}, forget: () => {} },
      developmentFolder: () => zaehler,
      running: () => false,
      platform: 'posix'
    })
    expect(await tools.answer(grantOf('zaehler'), 'status')).toEqual({ reason: 'switched-off' })
    expect(await tools.answer(grantOf('zaehler'), 'reload')).toEqual({ reason: 'switched-off' })
  })

  it.each([
    ['anderswo', absolutePath('/anderswo')],
    ['der Ordner der Umgebung', environment],
    ['der Ordner aller Erweiterungen', absolutePath('/projekt/.minimap/extensions')]
  ])('Status und Neuladen nur, wenn der Entwicklungsordner genau ihr Ordner ist, nicht %s', async (_, development) => {
    const { ask, refresh } = setup({ development })
    expect(await ask({ op: 'status' })).toEqual({ reason: 'not-development-folder' })
    expect(await ask({ op: 'reload' })).toEqual({ reason: 'not-development-folder' })
    expect(refresh).not.toHaveBeenCalled()
  })

  it('Status als Wort aus der Liste der App, mit Grund der Aufsicht', async () => {
    const { ask, list } = setup({
      development: zaehler,
      listed: [
        { id: 'zaehler', place: 'folder', state: { kind: 'untrusted', change: 'changed' } },
        { id: 'zaehler', place: 'user', state: { kind: 'ready' } }
      ]
    })
    expect(await ask({ op: 'status' })).toEqual({
      ok: true,
      result: { id: 'zaehler', place: 'folder', state: { kind: 'untrusted', change: 'changed' } }
    })
    expect(list).toHaveBeenCalledWith(environment, { remember: false })
  })

  it('eine abgestürzte Erweiterung steht als fehlgeschlagen mit Grund; eine fehlende als not-found', async () => {
    const crashed = setup({
      development: absolutePath('/daten/extensions/kaputt'),
      listed: [{ id: 'kaputt', place: 'user', state: { kind: 'ready' } }],
      grant: grantOf('kaputt', 'user')
    })
    expect(await crashed.ask({ op: 'status' })).toEqual({
      ok: true,
      result: { id: 'kaputt', place: 'user', state: { kind: 'failed', reason: 'crashed' } }
    })
    const absent = setup({ development: zaehler, listed: [] })
    expect(await absent.ask({ op: 'status' })).toEqual({ reason: 'not-found' })
  })

  it('Neuladen liest die Liste neu, gleicht den Erweiterungs-Host ab und sagt es den Fenstern (erweiterungen/13)', async () => {
    const { ask, list, refresh, forget, reloaded } = setup({ development: zaehler })
    expect(await ask({ op: 'reload' })).toMatchObject({ ok: true, result: { id: 'zaehler' } })
    expect(list).toHaveBeenCalled()
    expect(refresh).toHaveBeenCalledOnce()
    expect(reloaded).toHaveBeenCalledWith('zaehler')
    expect(forget).toHaveBeenCalledWith('zaehler')
  })

  it('außerhalb des Entwicklungsordners erfährt kein Fenster etwas', async () => {
    const { ask, reloaded } = setup()
    expect(await ask({ op: 'reload' })).toEqual({ reason: 'not-development-folder' })
    expect(reloaded).not.toHaveBeenCalled()
  })

  it('die Ereignisse laufender Erweiterungen kommen als Daten, ohne Entwicklungsordner', async () => {
    const { ask } = setup()
    const answer = (await ask({ op: 'events' })) as { ok: true; result: { name: string }[] }
    expect(answer.result.map(({ name }) => name)).toEqual(['ext.zaehler.gezaehlt'])
  })
})

describe('events_since: nachlesen nach einem Cursor, nur zum Lesen (architecture/126)', () => {
  const at = Date.UTC(2026, 11, 20, 10)
  const event = (n: number, name: string, payload: object): CoreEvent => ({ name, id: eventIdOf('b1', n), at, payload })
  const project = '/projects/demo'
  const events = [
    event(1, 'environment.opened', { environment: project }),
    event(2, 'git.status-changed', { environment: project, checkout: '', state: 'changes' }),
    event(3, 'ticket.created', { environment: project, ticket: 'a.md' }),
    event(4, 'ticket.created', { environment: '/projects/other', ticket: 'b.md' }),
    event(5, 'ext.zaehler.gezaehlt', { art: 'ticket' })
  ]

  /** Wie `routeAll` den Werkzeugen das Journal gibt: mit dem Katalog zur Laufzeit; `git` ist abgeschaltet. */
  async function connected() {
    const made = setup()
    const journal = memoryJournal()
    for (const one of events) journal.deliver(one)
    const plugins = pluginEventCatalog((id) => id !== 'git')
    made.tools.connectEvents((cursor, keep) => journal.since(cursor, (one) => plugins.accepts(one) && keep(one)))
    // Wie das Gateway die Frage liest: nach dem Schema von `events_since`.
    const since = async (query: object) => made.ask({ op: 'since', since: v.parse(eventsSinceInput, query) })
    return { ...made, since }
  }

  const names = (answer: unknown) => (answer as { result: { events: CoreEvent[] } }).result.events.map(({ id }) => id)

  it('liest nach dem Cursor, ohne ein Ereignis einer abgeschalteten Erweiterung', async () => {
    const { since } = await connected()
    const answer = await since({ cursor: 'b1:1' })
    expect(names(answer)).toEqual(['b1:3', 'b1:4', 'b1:5'])
    expect(answer).toMatchObject({ ok: true, result: { more: false, cursor: 'b1:5' } })
  })

  it('ohne Cursor ab dem ältesten Ereignis des Journals', async () => {
    const { since } = await connected()
    expect(names(await since({}))).toEqual(['b1:1', 'b1:3', 'b1:4', 'b1:5'])
  })

  it('ein abgelaufener oder unbekannter Cursor ist expired, als Wort', async () => {
    const { since } = await connected()
    expect(await since({ cursor: 'b0:9' })).toEqual({ reason: 'expired' })
  })

  it('nur genannte Namen, mit where und Seite; der Cursor ist das letzte gelieferte Ereignis', async () => {
    const { since } = await connected()
    const filtered = await since({ names: ['ticket.created'], where: { environment: { prefix: '/projects/d' } } })
    expect(names(filtered)).toEqual(['b1:3'])
    const page = await since({ cursor: 'b1:1', limit: 1 })
    expect(page).toMatchObject({ result: { more: true, cursor: 'b1:3' } })
    expect(names(page)).toEqual(['b1:3'])
  })

  it('ohne Frage oder vor dem Anschluss ans Journal kommt ein Grund, nie ein Ereignis', async () => {
    const { ask } = await connected()
    expect(await ask({ op: 'since' })).toEqual({ reason: 'invalid-input' })
    const unconnected = setup()
    expect(await unconnected.ask({ op: 'since', since: {} })).toEqual({ reason: 'app-not-running' })
  })
})
