import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { WebContents } from 'electron'
import { afterAll, beforeEach, expect, it, vi } from 'vitest'
import { setup } from '../../../../../src/shared/contract/setup'
import type { SetupStatus } from '../../../../../src/shared/setup/model'
import type { AppRouter } from '../../../../../src/main/ipc/sender'
import { routeSetup } from '../../../../../src/main/ipc/routes/setup'
import { memoryFiles } from '../../../../fakes/memory-files'
import { createAppData } from '../../../../../src/main/adapters/app-data'
import type { SetupParts } from '../../../../../src/main/ipc/routes/setup'

type FakeWindow = {
  environment: { path: string }
  contents: { isDestroyed: () => boolean; send: (channel: string, value: unknown) => void }
}

const state = vi.hoisted(() => ({
  userData: '',
  configured: false,
  windows: [] as FakeWindow[]
}))

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }
vi.mock('../../../../../src/main/setup/session-templates', () => ({ sessionTemplateSeeder: () => ({}) }))
vi.mock('../../../../../src/main/setup/setup', () => ({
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

type Handler = (input: unknown, sender: WebContents) => unknown
type Route = { call: (entry: { channel: string }, folder: string) => unknown }

function routes(): Route {
  const handlers = new Map<string, Handler>()
  const register = (entry: { channel: string }, handler: Handler): { dispose(): void } => {
    handlers.set(entry.channel, handler)
    return { dispose() {} }
  }
  // Die Einrichtung selbst ist ersetzt: Der Datei-Port wird nur weitergereicht.
  const parts = {
    files: memoryFiles({}),
    appData: createAppData((name) => `${state.userData}/${name}`),
    appFiles: {
      file: (name: string) => `${state.userData}/${name}`,
      info: () => ({ version: '1.0.0', packaged: true, runtime: '1' })
    },
    registry: {
      // Das Fenster, das fragt, trägt den Ordner im Feld `environment`.
      environmentOf: (sender: { environment?: string }) =>
        sender.environment ? { path: sender.environment, name: '' } : null,
      environmentPages: () => state.windows.map(({ environment, contents }) => ({ environment, page: contents }))
    },
    log
  } as unknown as SetupParts
  routeSetup({ handle: register, on: register } as unknown as AppRouter, parts)
  return {
    call: (entry, folder) => handlers.get(entry.channel)!({}, { environment: folder } as unknown as WebContents)
  }
}

const status = (route: Route, folder: string): Promise<SetupStatus> =>
  route.call(setup.status, folder) as Promise<SetupStatus>

let counter = 0
beforeEach(() => {
  state.userData = join(root, `profil-${++counter}`)
  state.configured = false
  state.windows = []
})

it('meldet ohne settings.json: nicht ausgeblendet, noch nicht angeboten (Vorgabe: Auto-Angebot an)', async () => {
  expect(await status(routes(), 'C:/Ostlicht')).toEqual({ configured: false, hintDismissed: false, offered: false })
})

it('merkt das Angebot je Ordner in settings.json, einmal, und lässt andere Einstellungen stehen (6793)', async () => {
  seed({ theme: 'dunkel' })
  const route = routes()
  route.call(setup.markOffered, 'C:/Ostlicht')
  route.call(setup.markOffered, 'C:/Ostlicht')
  expect(settings()).toEqual({ version: 1, theme: 'dunkel', setupOffered: ['C:/Ostlicht'] })
  expect(await status(route, 'C:/Ostlicht')).toMatchObject({ offered: true, hintDismissed: false })
  // Ein anderer Ordner ist davon unberührt.
  expect(await status(route, 'C:/Westwind')).toMatchObject({ offered: false })
  route.call(setup.markOffered, 'C:/Westwind')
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
    contents: { isDestroyed: () => destroyed, send: (channel, value) => void sent.push([name, channel, value]) }
  })
  state.windows = [
    window('C:/Westwind', 'eins'),
    window('C:/Westwind', 'zwei'),
    window('C:/Ostlicht', 'fremd'),
    window('C:/Westwind', 'zu', true)
  ]
  seed({ setupOffered: ['C:/Westwind'] })
  const route = routes()
  route.call(setup.dismissHint, 'C:/Westwind')
  await vi.waitFor(() => expect(sent).toHaveLength(2))
  // Gemerkt in settings.json, nicht im Ordner; das Angebot bleibt stehen.
  expect(settings()).toEqual({ version: 1, setupOffered: ['C:/Westwind'], setupHintDismissed: ['C:/Westwind'] })
  const now: SetupStatus = { configured: false, hintDismissed: true, offered: true }
  expect(sent).toEqual([
    ['eins', setup.statusChanged.channel, now],
    ['zwei', setup.statusChanged.channel, now]
  ])
  // Ein zweites Ausblenden schreibt keinen doppelten Eintrag.
  route.call(setup.dismissHint, 'C:/Westwind')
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
  route.call(setup.markOffered, 'C:/Ostlicht')
  expect(settings()).toEqual({ version: 1, setupOffered: ['C:/Ostlicht'] })
})

it('ignoriert Einträge in settings.json, die keine Ordner sind', async () => {
  seed({ setupHintDismissed: ['C:/Ostlicht', 7, null], setupOffered: 'C:/Ostlicht' })
  expect(await status(routes(), 'C:/Ostlicht')).toEqual({ configured: false, hintDismissed: true, offered: false })
})
