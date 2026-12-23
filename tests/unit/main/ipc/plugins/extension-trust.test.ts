import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Die Vertrauensfrage im Lader (erweiterungen/11, Q7): Erweiterungen aus `.minimap/extensions/` starten erst nach dem
 * Vertrauen für den Ordner, gebunden an den Hash über ihren Inhalt. Ändert sich eine Datei, liefert das Protokoll
 * nichts mehr, und die Liste fragt erneut („neu“, „geändert“). Vertrauen gilt je Umgebung, steht in den Nutzerdaten
 * und lässt sich zurücknehmen. Mit dem echten Datei-Port in einem Temp-Ordner.
 */
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { extensionUrl } from '@src/shared/extension-api/hosting'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { createUserExtensions } from '@src/main/ipc/plugins/user-extensions'
import { failingAppData, memoryAppData } from '@tests/fakes/app-data'
import { tryFileSymlink } from '@tests/file-symlink'

let temp: string
let first: AbsolutePath
let second: AbsolutePath

const manifest = (id: string, version = '1.0.0') =>
  JSON.stringify({ id, name: id, version, minAppVersion: '0.1.0', renderer: 'dist/renderer.js', messages: { en: {} } })

async function extension(environment: string, id: string, code = 'export default {}', version?: string) {
  const folder = join(environment, '.minimap', 'extensions', id)
  await mkdir(join(folder, 'dist'), { recursive: true })
  await writeFile(join(folder, 'extension.json'), manifest(id, version))
  await writeFile(join(folder, 'dist', 'renderer.js'), code)
}

beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-trust-')))
  first = absolutePath(join(temp, 'erster'))
  second = absolutePath(join(temp, 'zweiter'))
  await extension(first, 'team')
  await extension(first, 'linter', 'export default { linter: true }')
  await mkdir(join(temp, 'nutzerdaten'))
})

afterEach(async () => {
  await rm(temp, { recursive: true, force: true })
})

function loader(appData = memoryAppData().appData) {
  return createUserExtensions({
    files: environmentFiles,
    userFolder: absolutePath(join(temp, 'nutzerdaten')),
    appVersion: '0.1.0',
    reserved: [],
    data: jsonExtensions(appData, { error: () => {} })
  })
}

const states = (listed: { id: string; state: unknown }[]) =>
  Object.fromEntries(listed.map(({ id, state }) => [id, state]))
const hashes = (listed: { id: string; hash?: string }[]) =>
  Object.fromEntries(listed.flatMap(({ id, hash }) => (hash ? [[id, hash]] : [])))

describe('Ohne Vertrauen läuft kein Code aus dem Ordner', () => {
  it('nicht vertraut, mit Hash je Erweiterung, ohne Marke beim ersten Mal; das Protokoll liefert nichts', async () => {
    const extensions = loader()
    const listed = await extensions.list(first)
    expect(states(listed)).toEqual({ linter: { kind: 'untrusted' }, team: { kind: 'untrusted' } })
    expect(Object.values(hashes(listed))).toEqual([expect.stringMatching(/^[0-9a-f]{64}$/), expect.any(String)])
    expect(listed.every(({ scope }) => scope === undefined)).toBe(true)
    expect((await extensions.respond(extensionUrl('team', 'dist/renderer.js'))).status).toBe(404)
  })
})

describe('Vertrauen und starten', () => {
  it('bereit mit Umgebung in der Adresse; das Protokoll liefert die vertrauten Dateien', async () => {
    const { appData, files } = memoryAppData()
    const extensions = loader(appData)
    const asked = await extensions.list(first)
    expect(await extensions.trust(first, hashes(asked))).toEqual({ saved: true })
    expect(files.get(APP_FILES.extensionTrust)).toEqual({ [first]: hashes(asked) })
    const listed = await extensions.list(first)
    expect(states(listed)).toEqual({ linter: { kind: 'ready' }, team: { kind: 'ready' } })
    const scope = listed.find(({ id }) => id === 'linter')?.scope
    expect(scope).toMatch(/^[a-z0-9]+$/)
    const served = await extensions.respond(extensionUrl('linter', 'dist/renderer.js', scope))
    expect(served.status).toBe(200)
    expect(new TextDecoder().decode(served.body)).toBe('export default { linter: true }')
    // Ohne Umgebung in der Adresse nicht: Das wäre der Ort der Nutzerdaten.
    expect((await extensions.respond(extensionUrl('linter', 'dist/renderer.js'))).status).toBe(404)
  })

  it('vertraut wird nur der bestätigte Hash: Was sich vorher änderte, fragt weiter', async () => {
    const extensions = loader()
    const asked = await extensions.list(first)
    await writeFile(join(first, '.minimap/extensions/team/dist/renderer.js'), 'export default { anders: true }')
    await extensions.trust(first, hashes(asked))
    expect(states(await extensions.list(first))).toEqual({
      linter: { kind: 'ready' },
      team: { kind: 'untrusted', change: 'changed' }
    })
  })

  it('steht in den Nutzerdaten: Ein neuer Lader mit denselben Daten vertraut weiter', async () => {
    const { appData } = memoryAppData()
    const before = loader(appData)
    await before.trust(first, hashes(await before.list(first)))
    expect(states(await loader(appData).list(first))).toEqual({ linter: { kind: 'ready' }, team: { kind: 'ready' } })
  })

  it('ein Fehler beim Speichern ist ein Grund, kein Wurf; es bleibt nicht vertraut', async () => {
    const extensions = loader(failingAppData({ write: new Error('voll') }))
    expect(await extensions.trust(first, hashes(await extensions.list(first)))).toEqual({ reason: 'failed' })
    expect(states(await extensions.list(first))).toEqual({ linter: { kind: 'untrusted' }, team: { kind: 'untrusted' } })
  })

  it('unlesbares Vertrauen gilt als keins', async () => {
    const extensions = loader(failingAppData({ read: new Error('gesperrt') }))
    expect(states(await extensions.list(first))).toEqual({ linter: { kind: 'untrusted' }, team: { kind: 'untrusted' } })
  })
})

describe('Ändert sich der Inhalt, startet sie nicht, bis erneut vertraut wurde', () => {
  it('geändertes Bündel oder Manifest: geändert; hinzugekommen: neu; die übrigen bleiben bereit', async () => {
    const extensions = loader()
    await extensions.trust(first, hashes(await extensions.list(first)))
    await writeFile(join(first, '.minimap/extensions/team/extension.json'), manifest('team', '1.0.1'))
    await extension(first, 'neu-da')
    expect(states(await extensions.list(first))).toEqual({
      linter: { kind: 'ready' },
      'neu-da': { kind: 'untrusted', change: 'new' },
      team: { kind: 'untrusted', change: 'changed' }
    })
  })

  it('auch eine neue Datei im Ordner der Erweiterung zählt', async () => {
    const extensions = loader()
    await extensions.trust(first, hashes(await extensions.list(first)))
    await writeFile(join(first, '.minimap/extensions/linter/dist/chunk.js'), 'export const x = 1')
    expect(states(await extensions.list(first))['linter']).toEqual({ kind: 'untrusted', change: 'changed' })
  })

  it('ändert sich eine Datei nach dem Lesen der Liste, liefert das Protokoll sie nicht', async () => {
    const extensions = loader()
    await extensions.trust(first, hashes(await extensions.list(first)))
    const scope = (await extensions.list(first)).find(({ id }) => id === 'team')?.scope
    await writeFile(join(first, '.minimap/extensions/team/dist/renderer.js'), 'export default { boese: true }')
    expect((await extensions.respond(extensionUrl('team', 'dist/renderer.js', scope))).status).toBe(404)
  })

  it('Verweise im Ordner einer Erweiterung zählen nicht und werden nicht geliefert', async ({ skip }) => {
    const extensions = loader()
    await writeFile(join(temp, 'draussen.js'), 'export default {}')
    // Datei-Links legt Windows ohne Entwicklermodus nicht an (EPERM); dort prüft der Ordner-Verweis darunter.
    if (!(await tryFileSymlink(join(temp, 'draussen.js'), join(first, '.minimap/extensions/team/dist/link.js'))))
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    await extensions.trust(first, hashes(await extensions.list(first)))
    const scope = (await extensions.list(first)).find(({ id }) => id === 'team')?.scope
    expect((await extensions.respond(extensionUrl('team', 'dist/link.js', scope))).status).toBe(404)
  })

  it('ein Ordner-Verweis wird nicht geliefert, ein echter Unterordner schon', async () => {
    const extensions = loader()
    await mkdir(join(first, '.minimap/extensions/team/dist/echt'))
    await writeFile(join(first, '.minimap/extensions/team/dist/echt/teil.js'), 'export default {}')
    await mkdir(join(temp, 'draussen'))
    await writeFile(join(temp, 'draussen', 'link.js'), 'export default {}')
    // Unter Windows ein Junction: Das darf jeder Nutzer anlegen.
    await symlink(
      join(temp, 'draussen'),
      join(first, '.minimap/extensions/team/dist/verweis'),
      process.platform === 'win32' ? 'junction' : 'dir'
    )
    await extensions.trust(first, hashes(await extensions.list(first)))
    const scope = (await extensions.list(first)).find(({ id }) => id === 'team')?.scope
    expect((await extensions.respond(extensionUrl('team', 'dist/echt/teil.js', scope))).status).toBe(200)
    expect((await extensions.respond(extensionUrl('team', 'dist/verweis/link.js', scope))).status).toBe(404)
  })
})

describe('Je Umgebung', () => {
  it('Vertrauen für einen Ordner gilt nicht für einen anderen mit denselben Erweiterungen', async () => {
    await extension(second, 'team')
    const extensions = loader()
    await extensions.trust(first, hashes(await extensions.list(first)))
    expect(states(await extensions.list(second))).toEqual({ team: { kind: 'untrusted' } })
  })

  it('zwei vertraute Ordner mit derselben id liefern je ihre eigene Datei', async () => {
    await extension(second, 'team', 'export default { zweiter: true }')
    const extensions = loader()
    await extensions.trust(first, hashes(await extensions.list(first)))
    await extensions.trust(second, hashes(await extensions.list(second)))
    const [one, two] = [await extensions.list(first), await extensions.list(second)]
    const scopeOf = (listed: typeof one) => listed.find(({ id }) => id === 'team')?.scope
    expect(scopeOf(one)).not.toBe(scopeOf(two))
    const body = async (scope?: string) =>
      new TextDecoder().decode((await extensions.respond(extensionUrl('team', 'dist/renderer.js', scope))).body)
    expect(await body(scopeOf(one))).toBe('export default {}')
    expect(await body(scopeOf(two))).toBe('export default { zweiter: true }')
  })
})

describe('Vertrauen zurücknehmen', () => {
  it('danach nicht vertraut, ohne Marke; das Protokoll liefert nichts mehr; die Nutzerdaten vergessen es', async () => {
    const { appData, files } = memoryAppData()
    const extensions = loader(appData)
    await extensions.trust(first, hashes(await extensions.list(first)))
    const scope = (await extensions.list(first)).find(({ id }) => id === 'team')?.scope
    expect(await extensions.revokeTrust(first)).toEqual({ saved: true })
    expect(files.get(APP_FILES.extensionTrust)).toEqual({})
    expect(states(await extensions.list(first))).toEqual({ linter: { kind: 'untrusted' }, team: { kind: 'untrusted' } })
    expect((await extensions.respond(extensionUrl('team', 'dist/renderer.js', scope))).status).toBe(404)
  })
})
