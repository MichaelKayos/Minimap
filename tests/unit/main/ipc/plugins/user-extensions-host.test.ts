import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Was der Lader dem Erweiterungs-Host-Prozess gibt (erweiterungen/12): die Haupt-Teile der bereiten Erweiterungen aus
 * den Nutzerdaten und aus vertrauten Ordnern, als geprüfter Code. Aus einem Ordner nur Bytes mit dem Hash der Lesung
 * (erweiterungen/11), sonst liefe zwischen Liste und Start ungeprüfter Code. Im abgesicherten Start (Q23) läuft von
 * Nutzern nichts: kein Haupt-Teil, kein Bündel, Zustand `safe-mode`. Mit dem echten Datei-Port in einem Temp-Ordner.
 */
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { extensionUrl } from '@src/shared/extension-api/hosting'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createUserExtensions } from '@src/main/ipc/plugins/user-extensions'
import { createExtensionHost } from '@src/main/ipc/plugins/extension-host'
import { routeUserExtensions } from '@src/main/ipc/routes/user-extensions'
import { userExtensions } from '@src/shared/contract/user-extensions'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { memoryAppData } from '@tests/fakes/app-data'

let temp: string
let users: string
let folder: AbsolutePath

const manifest = (id: string, main?: string) =>
  JSON.stringify({
    id,
    name: id,
    version: '1.0.0',
    minAppVersion: '0.1.0',
    renderer: 'dist/renderer.js',
    ...(main && { main }),
    messages: { en: {} }
  })

async function extension(root: string, id: string, main?: string) {
  await mkdir(join(root, id, 'dist'), { recursive: true })
  await writeFile(join(root, id, 'extension.json'), manifest(id, main && 'dist/main.js'))
  await writeFile(join(root, id, 'dist', 'renderer.js'), 'export default {}')
  if (main) await writeFile(join(root, id, 'dist', 'main.js'), main)
}

beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-host-')))
  users = join(temp, 'nutzerdaten')
  folder = absolutePath(join(temp, 'ordner'))
  await extension(users, 'zaehler', 'export default { zaehler: 1 }')
  await extension(users, 'nur-oberflaeche')
  await extension(join(folder, '.minimap', 'extensions'), 'team', 'export default { team: 1 }')
})

afterEach(async () => {
  await rm(temp, { recursive: true, force: true })
})

const loader = (safeMode = false, files: typeof environmentFiles = environmentFiles) =>
  createUserExtensions({
    files,
    userFolder: absolutePath(users),
    appVersion: '0.1.0',
    reserved: [],
    data: jsonExtensions(memoryAppData().appData, { error: () => {} }),
    safeMode
  })

async function trusted(extensions = loader(), at = folder) {
  const listed = await extensions.list(at)
  const hash = listed.find(({ id }) => id === 'team')?.hash
  if (!hash) throw new Error('kein Hash')
  extensions.trust(at, { team: hash })
  await extensions.list(at)
  return extensions
}

/** Ein Datei-Port, dessen Lesen von Bytes der Test anhalten kann: `hold`, bis `release`. */
function gatedFiles() {
  let gate: Promise<void> | undefined
  let open = () => {}
  let waiting = false
  const files: typeof environmentFiles = {
    ...environmentFiles,
    readBytes: async (...args: Parameters<typeof environmentFiles.readBytes>) => {
      if (gate) {
        waiting = true
        await gate
      }
      return environmentFiles.readBytes(...args)
    }
  }
  return {
    files,
    hold: () => void (gate = new Promise((resolve) => (open = resolve))),
    release: () => ((gate = undefined), open()),
    waiting: () => waiting
  }
}

const keys = async (extensions: ReturnType<typeof loader>) => (await extensions.mainParts()).map(({ key }) => key)
const teamFile = (scope: string) => extensionUrl('team', 'dist/renderer.js', scope)

describe('Haupt-Teile für den Erweiterungs-Host (erweiterungen/12)', () => {
  it('aus den Nutzerdaten jede bereite mit main, mit Manifest und Code; ohne main keine', async () => {
    const extensions = loader()
    await extensions.list()
    const parts = await extensions.mainParts()
    expect(parts.map(({ key, code }) => ({ key, code }))).toEqual([
      { key: 'zaehler', code: 'export default { zaehler: 1 }' }
    ])
    expect(parts[0]?.manifest).toMatchObject({ id: 'zaehler', main: 'dist/main.js' })
  })

  it('aus einem Ordner erst nach dem Vertrauen, unter <id>.<scope>', async () => {
    const untrusted = loader()
    await untrusted.list(folder)
    expect((await untrusted.mainParts()).map(({ key }) => key)).toEqual(['zaehler'])

    const extensions = await trusted()
    expect((await extensions.mainParts()).map(({ key }) => key)).toEqual(['zaehler', 'team.f1'])
    expect(extensions.keyOf('team', folder)).toBe('team.f1')
    expect(extensions.keyOf('zaehler', folder)).toBe('zaehler')
    expect(extensions.keyOf('fremd', folder)).toBeUndefined()
  })

  it('das Manifest der Instanz, die keyOf wählt: Nutzerdaten vor Ordner, ein fremder Ordner hat keins', async () => {
    const untrusted = loader()
    await untrusted.list(folder)
    expect(untrusted.manifestOf('team', folder)).toBeUndefined()

    const extensions = await trusted()
    expect(extensions.manifestOf('zaehler', folder)?.id).toBe('zaehler')
    expect(extensions.manifestOf('zaehler')?.id).toBe('zaehler')
    expect(extensions.manifestOf('team', folder)?.id).toBe('team')
    expect(extensions.manifestOf('team')).toBeUndefined()
    expect(extensions.manifestOf('team', absolutePath(join(temp, 'ungelesen')))).toBeUndefined()
    expect(extensions.manifestOf('fremd', folder)).toBeUndefined()
  })

  it('ändern sich die Bytes nach der Lesung, startet der Haupt-Teil aus dem Ordner nicht', async () => {
    const extensions = await trusted()
    await writeFile(join(folder, '.minimap', 'extensions', 'team', 'dist', 'main.js'), 'process.exit(9)')
    expect((await extensions.mainParts()).map(({ key }) => key)).toEqual(['zaehler'])
  })
})

describe('Vertrauen zurücknehmen während einer Lesung (erweiterungen/11)', () => {
  it('eine Lesung, die vor dem Zurücknehmen begann, schreibt ihren alten Stand nicht zurück', async () => {
    const gated = gatedFiles()
    const extensions = await trusted(loader(false, gated.files))
    gated.hold()
    const reading = extensions.list(folder)
    await vi.waitFor(() => expect(gated.waiting()).toBe(true))
    extensions.revokeTrust(folder)
    gated.release()
    const listed = await reading
    expect(listed.find(({ id }) => id === 'team')?.state.kind).toBe('untrusted')
    expect(await keys(extensions)).toEqual(['zaehler'])
    expect((await extensions.respond(teamFile('f1'))).status).toBe(404)
  })
})

describe('Erweiterungen geschlossener Ordner (erweiterungen/11, 12)', () => {
  it('nach dem Schließen liefert der Ordner keine Datei und keinen Haupt-Teil mehr', async () => {
    const extensions = await trusted()
    expect((await extensions.respond(teamFile('f1'))).status).toBe(200)
    extensions.release(folder)
    expect(await keys(extensions)).toEqual(['zaehler'])
    expect(extensions.keyOf('team', folder)).toBeUndefined()
    expect((await extensions.respond(teamFile('f1'))).status).toBe(404)
  })

  it('eine Lesung ohne offenes Fenster (Werkzeuge) legt keinen Eintrag an', async () => {
    const extensions = await trusted()
    extensions.release(folder)
    const listed = await extensions.list(folder, { remember: false })
    expect(listed.find(({ id }) => id === 'team')?.state.kind).toBe('ready')
    expect(await keys(extensions)).toEqual(['zaehler'])
  })

  it('eine neue Umgebung bekommt nie die Kennung einer anderen, auch nach dem Schließen', async () => {
    const second = absolutePath(join(temp, 'zweiter'))
    const third = absolutePath(join(temp, 'dritter'))
    for (const root of [second, third])
      await extension(join(root, '.minimap', 'extensions'), 'team', 'export default {}')
    const extensions = await trusted(await trusted(), second)
    extensions.release(folder)
    await trusted(extensions, third)
    expect(await keys(extensions)).toEqual(['zaehler', 'team.f2', 'team.f3'])
  })
})

describe('Ein Name, der schon im Register steht (erweiterungen/19, Kriterium 8)', () => {
  it('schaltet auch den Haupt-Teil ab: der Host startet ihn nicht, die Liste und extension.disabled nennen name-conflict', async () => {
    // `canvas` ist eine Kern-Erweiterung: Dieselbe `id` aus den Nutzerdaten steht schon im Register.
    await extension(users, 'canvas', 'export default {}')
    const extensions = loader()
    await extensions.list()
    const notify = vi.fn()
    const supervisor = createExtensionHost({
      start: () => ({ dispose: vi.fn(), onExit: vi.fn() }),
      parts: () => extensions.mainParts(),
      disabled: () => [],
      safeMode: false,
      notify,
      log: { error: vi.fn(), info: vi.fn() }
    })
    await supervisor.refresh()
    expect((await supervisor.parts()).map(({ key }) => key)).toEqual(['zaehler'])
    // `notify` sendet `user-extensions.disabled` und `extension.disabled` (`extension-host-parts.ts`).
    expect(notify).toHaveBeenCalledWith('canvas', 'name-conflict')
    const window = fakePage(1)
    const harness = routeHarness<Page>((router) =>
      routeUserExtensions(router, extensions, { environmentOf: () => null }, { ...supervisor, restart: vi.fn() })
    )
    const listed = await harness.call(userExtensions.list, undefined, window)
    expect(listed.find(({ id }) => id === 'canvas')?.state).toEqual({ kind: 'failed', reason: 'name-conflict' })
    expect(listed.find(({ id }) => id === 'zaehler')?.state).toEqual({ kind: 'ready' })
    supervisor.dispose()
  })
})

describe('Abgesicherter Start ohne Nutzer-Erweiterungen (erweiterungen/12, Q23)', () => {
  it('die Liste zeigt sie mit Zustand safe-mode; kein Haupt-Teil, kein Bündel', async () => {
    const extensions = loader(true)
    const listed = await extensions.list(folder)
    expect(listed.map(({ id, state }) => ({ id, state }))).toEqual([
      { id: 'nur-oberflaeche', state: { kind: 'safe-mode' } },
      { id: 'zaehler', state: { kind: 'safe-mode' } },
      { id: 'team', state: { kind: 'safe-mode' } }
    ])
    expect(await extensions.mainParts()).toEqual([])
    expect((await extensions.respond(extensionUrl('zaehler', 'dist/renderer.js'))).status).toBe(404)
  })
})
