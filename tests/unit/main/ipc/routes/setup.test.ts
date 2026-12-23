import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WindowConnection } from '@src/main/ports/connection'
import { afterAll, beforeEach, expect, it, vi } from 'vitest'
import { setup } from '@src/shared/contract/setup'
import type { SetupStatus } from '@src/shared/setup/model'
import { routeHarness } from '@tests/support/route-harness'
import { routeSetup } from '@src/main/ipc/routes/setup'
import { runSetup } from '@src/main/setup'
import { memoryFiles } from '@tests/fakes/memory-files'
import { createAppData } from '@src/main/adapters/app-data'
import { createSettings } from '@src/main/settings'
import type { SetupParts } from '@src/main/ipc/routes/setup'

type FakeWindow = {
  environment: { path: string }
  contents: { isClosed: () => boolean; send: (channel: string, value: unknown) => void }
}

const state = vi.hoisted(() => ({
  userData: '',
  configured: false,
  windows: [] as FakeWindow[]
}))

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }
vi.mock('@src/main/setup/session-templates', () => ({ sessionTemplateSeeder: () => ({}) }))
vi.mock('@src/main/setup/setup', () => ({
  setupState: () => Promise.resolve(state.configured ? { configured: true, newer: false } : { configured: false }),
  planSetup: vi.fn(),
  runSetup: vi.fn()
}))

const root = mkdtempSync(join(tmpdir(), 'minimap-setup-route-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

const settingsFile = (): string => join(state.userData, 'settings.json')
const settings = (): Record<string, unknown> => JSON.parse(readFileSync(settingsFile(), 'utf8'))

/** Legt `settings.json` vor, wie sie ein früherer Start hinterlassen hat. */
function seed(content: unknown): void {
  mkdirSync(state.userData, { recursive: true })
  writeFileSync(settingsFile(), typeof content === 'string' ? content : JSON.stringify(content))
}

/** Die Routen der Einrichtung; das Fenster, das fragt, trägt den Ordner im Feld `environment`. */
function routes(setupAllowed?: SetupParts['setupAllowed']) {
  // Die Einrichtung selbst ist ersetzt: Der Datei-Port wird nur weitergereicht.
  const parts = {
    setupAllowed,
    files: memoryFiles({}),
    settings: createSettings({
      store: jsonSettings(createAppData((name) => `${state.userData}/${name}`)),
      broadcast: vi.fn(),
      log
    }),
    appFiles: {
      file: (name: string) => `${state.userData}/${name}`,
      info: () => ({ version: '1.0.0', packaged: true, runtime: '1' })
    },
    registry: {
      environmentOf: (sender: { environment?: string }) =>
        sender.environment ? { path: sender.environment, name: '' } : null,
      environmentPages: () => state.windows.map(({ environment, contents }) => ({ environment, page: contents }))
    },
    log
  } as unknown as SetupParts
  return routeHarness<WindowConnection>((router) => routeSetup(router, parts))
}
type Route = ReturnType<typeof routes>

/** Das Fenster eines Ordners. */
const from = (folder: string): WindowConnection =>
  ({ kind: 'window', environment: folder }) as unknown as WindowConnection

const status = (route: Route, folder: string): Promise<SetupStatus> => route.call(setup.status, undefined, from(folder))

let counter = 0
beforeEach(() => {
  vi.mocked(runSetup).mockReset()
  log.error.mockClear()
  state.userData = join(root, `profil-${++counter}`)
  state.configured = false
  state.windows = []
})

it('prüft vor dem Einrichten die Regel des Fensters und schreibt bei Ablehnung nichts', async () => {
  const allowed = vi.fn(() => false)
  const result = await routes(allowed).call(setup.run, {}, from('/a'))
  expect(result).toEqual({ kind: 'failed', path: '/a', reason: 'error', fileReason: 'denied', created: [] })
  expect(allowed).toHaveBeenCalledWith('/a')
  expect(runSetup).not.toHaveBeenCalled()
  expect(log.error).not.toHaveBeenCalled()
})

it('meldet die erfolgreiche Einrichtung der Umgebung und reicht die gewählte Sprache weiter', async () => {
  const send = vi.fn()
  state.windows = [{ environment: { path: '/a' }, contents: { isClosed: () => false, send } }]
  vi.mocked(runSetup).mockImplementationOnce(async () => {
    state.configured = true
    return { kind: 'done', created: ['AGENTS.md'], initPrompt: 'Start' }
  })
  expect(await routes(() => true).call(setup.run, { language: 'en' }, from('/a'))).toMatchObject({ kind: 'done' })
  expect(runSetup).toHaveBeenCalledWith(expect.anything(), '/a', undefined, expect.objectContaining({ language: 'en' }))
  expect(send).toHaveBeenCalledWith(setup.statusChanged.channel, expect.objectContaining({ configured: true }))
  expect(log.error).not.toHaveBeenCalled()
})

it.each([{ fileReason: 'denied' as const }, { message: 'Abbruch' }])(
  'bewahrt den Grund nach einer fehlgeschlagenen Einrichtung (%o)',
  async (detail) => {
    const failed = { kind: 'failed' as const, path: 'AGENTS.md', created: [], reason: 'error' as const, ...detail }
    vi.mocked(runSetup).mockResolvedValueOnce(failed)
    expect(await routes().call(setup.run, {}, from('/a'))).toEqual(failed)
    expect(log.error).toHaveBeenCalledWith(
      'setup.run',
      expect.objectContaining({ message: expect.stringContaining(detail.fileReason ?? detail.message) })
    )
  }
)

it('meldet ohne settings.json: nicht ausgeblendet, noch nicht angeboten (Vorgabe: Auto-Angebot an)', async () => {
  expect(await status(routes(), 'C:/Ostlicht')).toEqual({ configured: false, hintDismissed: false, offered: false })
})

it('merkt das Angebot je Ordner in settings.json, einmal, und lässt andere Einstellungen stehen (6793)', async () => {
  seed({ theme: 'dunkel' })
  const route = routes()
  route.send(setup.markOffered, undefined, from('C:/Ostlicht'))
  route.send(setup.markOffered, undefined, from('C:/Ostlicht'))
  expect(settings()).toEqual({ version: 1, theme: 'dunkel', setupOffered: ['C:/Ostlicht'] })
  expect(await status(route, 'C:/Ostlicht')).toMatchObject({ offered: true, hintDismissed: false })
  // Ein anderer Ordner ist davon unberührt.
  expect(await status(route, 'C:/Westwind')).toMatchObject({ offered: false })
  route.send(setup.markOffered, undefined, from('C:/Westwind'))
  expect(settings()['setupOffered']).toEqual(['C:/Ostlicht', 'C:/Westwind'])
})

it('gilt mit setupAutoOffer false als angeboten, auch ohne Eintrag (6793)', async () => {
  seed({ setupAutoOffer: false })
  expect(await status(routes(), 'C:/Ostlicht')).toMatchObject({ offered: true })
  // Alles andere als false lässt das Angebot an.
  seed({ setupAutoOffer: true })
  expect(await status(routes(), 'C:/Ostlicht')).toMatchObject({ offered: false })
})

it('blendet den Hinweis je Ordner aus und meldet den neuen Stand allen offenen Fenstern dieses Ordners (6841)', async () => {
  const sent: Array<[string, string, unknown]> = []
  const window = (path: string, name: string, destroyed = false): FakeWindow => ({
    environment: { path },
    contents: { isClosed: () => destroyed, send: (channel, value) => void sent.push([name, channel, value]) }
  })
  state.windows = [
    window('C:/Westwind', 'eins'),
    window('C:/Westwind', 'zwei'),
    window('C:/Ostlicht', 'fremd'),
    window('C:/Westwind', 'zu', true)
  ]
  seed({ setupOffered: ['C:/Westwind'] })
  const route = routes()
  route.send(setup.dismissHint, undefined, from('C:/Westwind'))
  await vi.waitFor(() => expect(sent).toHaveLength(2))
  // Gemerkt in settings.json, nicht im Ordner; das Angebot bleibt stehen.
  expect(settings()).toEqual({ version: 1, setupOffered: ['C:/Westwind'], setupHintDismissed: ['C:/Westwind'] })
  const now: SetupStatus = { configured: false, hintDismissed: true, offered: true }
  expect(sent).toEqual([
    ['eins', setup.statusChanged.channel, now],
    ['zwei', setup.statusChanged.channel, now]
  ])
  // Ein zweites Ausblenden schreibt keinen doppelten Eintrag.
  route.send(setup.dismissHint, undefined, from('C:/Westwind'))
  await vi.waitFor(() => expect(sent).toHaveLength(4))
  expect(settings()['setupHintDismissed']).toEqual(['C:/Westwind'])
  // Ein anderer Ordner behält seinen Hinweis.
  expect(await status(route, 'C:/Ostlicht')).toMatchObject({ hintDismissed: false })
})

it('meldet configured aus dem Ordner, nicht aus settings.json', async () => {
  state.configured = true
  expect(await status(routes(), 'C:/Ostlicht')).toMatchObject({ configured: true })
})

it('liest eine kaputte settings.json als leer', async () => {
  seed('{ kein json')
  const route = routes()
  expect(await status(route, 'C:/Ostlicht')).toEqual({ configured: false, hintDismissed: false, offered: false })
  route.send(setup.markOffered, undefined, from('C:/Ostlicht'))
  expect(settings()).toEqual({ version: 1, setupOffered: ['C:/Ostlicht'] })
})

it('ignoriert Einträge in settings.json, die keine Ordner sind', async () => {
  seed({ setupHintDismissed: ['C:/Ostlicht', 7, null], setupOffered: 'C:/Ostlicht' })
  expect(await status(routes(), 'C:/Ostlicht')).toEqual({ configured: false, hintDismissed: true, offered: false })
})
