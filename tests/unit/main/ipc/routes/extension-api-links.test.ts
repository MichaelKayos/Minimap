import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Die Gurte der API v1 nach dem Auflösen (erweiterungen/09, Q6): Die Route prüft die Sperrliste auch gegen das
 * Ziel, auf das ein Eintrag nach Links und `..` zeigt, nicht nur gegen seinen Text. Mit echten Ordnern und Links
 * unter dem Temp-Ordner und dem Node-Adapter der Dateien; Ordner-Links als Junction, damit es auch unter Windows
 * ohne besondere Rechte geht.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { routeExtensionApi, type ExtensionApiParts } from '@src/main/ipc/routes/extension-api'
import type { Connection } from '@src/main/ports/connection'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import { extensionApi } from '@src/shared/contract/extension-api'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const window = fakePage(1)
const host = fakeConnection('extension-host-1', 'extension-host')

let root: AbsolutePath

beforeEach(() => {
  root = absolutePath(realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-ext-api-'))))
  mkdirSync(join(root, '.claude'))
  mkdirSync(join(root, '.minimap', 'extensions', 'fremd', 'dist'), { recursive: true })
  mkdirSync(join(root, 'docs'))
  mkdirSync(join(root, 'x'))
  writeFileSync(join(root, '.claude', 'settings.local.json'), '{"geheim":1}')
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

function route() {
  const opened = { name: 'repo', path: root }
  const parts: ExtensionApiParts = {
    registry: {
      environmentOf: () => opened,
      focusedPage: () => window,
      environmentPages: () => [{ environment: opened, page: window }]
    },
    files: environmentFiles,
    sessions: { environmentList: vi.fn() },
    tickets: { read: vi.fn(), write: vi.fn() },
    templates: vi.fn(),
    git: { state: vi.fn() },
    commands: { run: vi.fn() },
    extensionProfile: jsonExtensions(memoryAppData().appData, { error: () => {} }),
    log: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  }
  return routeHarness<Connection>((router) => routeExtensionApi(router, parts))
}

const create = (entry: string) => ({ environment: root, entry: entryPath(entry), text: 'x', expect: 'absent' as const })

describe('Gurte der API v1 nach dem Auflösen von Links (erweiterungen/09, Q6)', () => {
  it('ein Ordner-Link auf .claude/ legt dort keine Einstellungen an', async () => {
    symlinkSync(join(root, '.claude'), join(root, 'docs', 'cfg'), 'junction')
    expect(await route().call(extensionApi.updateFile, create('docs/cfg/settings.json'), host)).toEqual({
      reason: 'blocked'
    })
    expect(existsSync(join(root, '.claude', 'settings.json'))).toBe(false)
  })

  it('ein Ordner-Link auf eine Erweiterung schreibt nicht in ihren Code (nur der Kern schreibt dort)', async () => {
    symlinkSync(join(root, '.minimap', 'extensions'), join(root, 'docs', 'ext'), 'junction')
    expect(await route().call(extensionApi.updateFile, create('docs/ext/fremd/dist/main.js'), host)).toEqual({
      reason: 'blocked'
    })
    expect(existsSync(join(root, '.minimap', 'extensions', 'fremd', 'dist', 'main.js'))).toBe(false)
  })

  it('.. im Eintrag umgeht die Ordner des Kerns nicht', async () => {
    expect(
      await route().call(extensionApi.updateFile, create('x/../.minimap/extensions/fremd/dist/main.js'), host)
    ).toEqual({ reason: 'blocked' })
    expect(existsSync(join(root, '.minimap', 'extensions', 'fremd', 'dist', 'main.js'))).toBe(false)
  })

  // Links auf Dateien braucht unter Windows besondere Rechte.
  it.skipIf(process.platform === 'win32')('ein Datei-Link auf CLAUDE.md ändert sie nicht', async () => {
    writeFileSync(join(root, 'CLAUDE.md'), 'regeln')
    symlinkSync(join(root, 'CLAUDE.md'), join(root, 'docs', 'notiz.md'))
    const files = route()
    const read = await files.call(extensionApi.readFile, { environment: root, entry: entryPath('docs/notiz.md') }, host)
    if (!('version' in read)) throw new Error('nicht gelesen')
    const update = {
      environment: root,
      entry: entryPath('docs/notiz.md'),
      text: 'neu',
      expect: { version: read.version }
    }
    expect(await files.call(extensionApi.updateFile, update, host)).toEqual({ reason: 'blocked' })
    expect(readFileSync(join(root, 'CLAUDE.md'), 'utf8')).toBe('regeln')
  })

  it('schreibt weiter in gewöhnliche Dateien, auch über einen Link innerhalb der Umgebung', async () => {
    symlinkSync(join(root, 'x'), join(root, 'docs', 'alias'), 'junction')
    expect(await route().call(extensionApi.updateFile, create('docs/alias/neu.md'), host)).toMatchObject({
      version: expect.any(String)
    })
    expect(readFileSync(join(root, 'x', 'neu.md'), 'utf8')).toBe('x')
  })

  it('Lesen sperrt die Spec nicht (Q6 nennt nur Schreiben): .claude/ ist auch über einen Link lesbar', async () => {
    symlinkSync(join(root, '.claude'), join(root, 'docs', 'cfg'), 'junction')
    const read = await route().call(
      extensionApi.readFile,
      { environment: root, entry: entryPath('docs/cfg/settings.local.json') },
      host
    )
    expect(read).toMatchObject({ text: '{"geheim":1}' })
  })
})
