import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Die Ausnahme von der Vertrauensfrage im Entwicklermodus (erweiterungen/13, Q36; seit erweiterungen/32 über die
 * Fähigkeit `trust-exemption`): Nach jedem Bau ändert sich der Hash einer Erweiterung; im Entwicklungsordner, den der
 * Nutzer wählte, lädt sie trotzdem, solange ein Anbieter ihn deckt. Jeder andere Ordner fragt weiter. Das Protokoll
 * liefert auch hier nur Bytes mit dem Hash der letzten Lesung. Mit dem echten Datei-Port in einem Temp-Ordner; der
 * Anbieter ist eine Probe im echten Register der Fähigkeiten (ein Test des Kerns, ohne die Erweiterungs-Entwicklung).
 */
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { extensionUrl } from '@src/shared/extension-api/hosting'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { exemptOf } from '@src/main/ipc/plugins/trust-exemption'
import { createUserExtensions } from '@src/main/ipc/plugins/user-extensions'
import vertrauenAufheben from '@fixtures/erweiterungen/manifeste/ungueltig/vertrauen-aufheben.json'
import { memoryAppData } from '@tests/fakes/app-data'

let temp: string
let project: AbsolutePath
let other: AbsolutePath
let users: AbsolutePath

const manifest = (id: string) =>
  JSON.stringify({
    id,
    name: id,
    version: '1.0.0',
    minAppVersion: '0.1.0',
    renderer: 'dist/renderer.js',
    messages: { en: {} }
  })

async function extension(root: string, id: string, code = 'export default {}') {
  await mkdir(join(root, id, 'dist'), { recursive: true })
  await writeFile(join(root, id, 'extension.json'), manifest(id))
  await writeFile(join(root, id, 'dist', 'renderer.js'), code)
}

const inFolder = (environment: string) => join(environment, '.minimap', 'extensions')

beforeEach(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-dev-')))
  project = absolutePath(join(temp, 'kosten'))
  other = absolutePath(join(temp, 'fremd'))
  users = absolutePath(join(temp, 'nutzerdaten'))
  await extension(inFolder(project), 'kosten')
  await extension(inFolder(other), 'fremd')
  await mkdir(users)
})

afterEach(async () => {
  await rm(temp, { recursive: true, force: true })
})

async function loader(on: boolean, folder: string = join(inFolder(project), 'kosten')) {
  const { appData } = memoryAppData()
  /** Deckt genau den Ordner `folder`, wie die Erweiterungs-Entwicklung ihren Entwicklungsordner. */
  const covers = (id: string, environment?: AbsolutePath) =>
    (environment === undefined ? join(users, id) : join(inFolder(environment), id)) === folder
  const log = { error: vi.fn() }
  const capabilities = createCapabilities(() => ['extension-development'], undefined, log)
  // Die Erweiterung an heißt Entwicklermodus an: ihr Anbieter im Register.
  const offer = on
    ? capabilities.add('extension-development', 'trust-exemption', {
        covers: ({ id, environment }) => ({ value: covers(id, environment) }),
        folder: () => ({ value: absolutePath(folder) })
      })
    : undefined
  const extensions = createUserExtensions({
    files: environmentFiles,
    userFolder: users,
    appVersion: '0.1.0',
    reserved: [],
    data: jsonExtensions(appData, { error: () => {} }),
    exempt: exemptOf(capabilities, log)
  })
  return { extensions, capabilities, offer, log }
}

const only = <T extends { id: string }>(listed: T[], id: string): T | undefined => listed.find((one) => one.id === id)

describe('Ausnahme von der Vertrauensfrage im Entwicklungsordner', () => {
  it('im Entwicklungsordner bereit ohne Vertrauen, mit Marke; das Protokoll liefert das Bündel', async () => {
    const { extensions } = await loader(true)
    const listed = only(await extensions.list(project), 'kosten')
    expect(listed).toMatchObject({ state: { kind: 'ready' }, development: true })
    const served = await extensions.respond(extensionUrl('kosten', 'dist/renderer.js', listed?.scope))
    expect(served.status).toBe(200)
  })

  it('nach einem neuen Bau bleibt sie bereit; das Protokoll liefert erst nach dem Neulesen die neuen Bytes', async () => {
    const { extensions } = await loader(true)
    const before = only(await extensions.list(project), 'kosten')
    await writeFile(join(inFolder(project), 'kosten', 'dist', 'renderer.js'), 'export default { neu: true }')
    const url = extensionUrl('kosten', 'dist/renderer.js', before?.scope)
    expect((await extensions.respond(url)).status).toBe(404)
    const after = only(await extensions.list(project), 'kosten')
    expect(after?.state).toEqual({ kind: 'ready' })
    expect(after?.hash).not.toBe(before?.hash)
    expect(new TextDecoder().decode((await extensions.respond(url)).body)).toBe('export default { neu: true }')
  })

  it('aus geschaltet (kein Anbieter mehr): sofort wieder mit Frage, das Protokoll liefert nichts, mainParts ist leer (erweiterungen/32)', async () => {
    const { extensions, offer } = await loader(true)
    const listed = only(await extensions.list(project), 'kosten')
    const url = extensionUrl('kosten', 'dist/renderer.js', listed?.scope)
    expect((await extensions.respond(url)).status).toBe(200)
    offer?.dispose()
    extensions.exemptionChanged()
    expect((await extensions.respond(url)).status).toBe(404)
    expect(await extensions.mainParts()).toEqual([])
    expect(only(await extensions.list(project), 'kosten')).toMatchObject({ state: { kind: 'untrusted' } })
  })

  it('antwortet der Anbieter unavailable oder wirft er, gilt die Frage (geschlossen bei Fehlern)', async () => {
    const { capabilities, log } = await loader(false)
    const exempt = exemptOf(capabilities, log)
    const unavailable = capabilities.add('extension-development', 'trust-exemption', {
      covers: () => ({ reason: 'unavailable' }),
      folder: () => ({ reason: 'unavailable' })
    })
    expect(exempt('kosten', project)).toBe(false)
    unavailable.dispose()
    capabilities.add('extension-development', 'trust-exemption', {
      covers: () => {
        throw new TypeError('kaputt')
      },
      folder: () => ({ value: undefined })
    })
    expect(exempt('kosten', project)).toBe(false)
    expect(log.error).toHaveBeenCalledOnce()
  })

  it('eine Nutzer-Erweiterung bietet sie nicht an: im Register abgewiesen, ihr Manifest ist ungültig', async () => {
    const { capabilities, extensions, log } = await loader(false)
    capabilities.add('fremd', 'trust-exemption', {
      covers: () => ({ value: true }),
      folder: () => ({ value: undefined })
    })
    expect(capabilities.get('trust-exemption')).toBeUndefined()
    expect(log.error).toHaveBeenCalledOnce()
    expect(only(await extensions.list(other), 'fremd')).toMatchObject({ state: { kind: 'untrusted' } })
    await mkdir(join(inFolder(project), 'nur-kern'), { recursive: true })
    await writeFile(join(inFolder(project), 'nur-kern', 'extension.json'), JSON.stringify(vertrauenAufheben))
    expect(only(await extensions.list(project), 'nur-kern')).toMatchObject({
      state: { kind: 'failed', reason: 'invalid-manifest' }
    })
  })

  it('ohne Entwicklermodus fragt auch der Entwicklungsordner', async () => {
    const { extensions } = await loader(false)
    expect(only(await extensions.list(project), 'kosten')).toMatchObject({ state: { kind: 'untrusted' } })
    expect(only(await extensions.list(project), 'kosten')).not.toHaveProperty('development')
  })

  it('ein Ordner über den Repos (etwa ~/code) hebt nichts auf: abgelehnt, jede Erweiterung fragt weiter', async () => {
    const { extensions } = await loader(true, temp)
    for (const [environment, id] of [
      [project, 'kosten'],
      [other, 'fremd']
    ] as const)
      expect(only(await extensions.list(environment), id)).toMatchObject({ state: { kind: 'untrusted' } })
  })

  it('der Ordner einer Erweiterung deckt nur sie, nicht die daneben', async () => {
    await extension(inFolder(project), 'zweite')
    const { extensions } = await loader(true)
    const listed = await extensions.list(project)
    expect(only(listed, 'kosten')).toMatchObject({ state: { kind: 'ready' }, development: true })
    expect(only(listed, 'zweite')).toMatchObject({ state: { kind: 'untrusted' } })
    expect(only(listed, 'zweite')).not.toHaveProperty('development')
  })

  it('ein Ordner außerhalb des Entwicklungsordners fragt weiter', async () => {
    const { extensions } = await loader(true)
    expect(only(await extensions.list(other), 'fremd')).toMatchObject({ state: { kind: 'untrusted' } })
    expect(only(await extensions.list(other), 'fremd')).not.toHaveProperty('development')
  })

  it('eine Erweiterung der Nutzerdaten im Entwicklungsordner trägt die Marke', async () => {
    await extension(users, 'eigen')
    const { extensions } = await loader(true, join(users, 'eigen'))
    expect(only(await extensions.list(), 'eigen')).toMatchObject({ state: { kind: 'ready' }, development: true })
  })
})

describe('Abhängigkeiten im Ordner der Erweiterung', () => {
  it('node_modules zählt nicht zum Inhalt: viele Dateien dort halten sie nicht auf, ändern den Hash nicht', async () => {
    const { extensions } = await loader(false)
    const before = only(await extensions.list(project), 'kosten')?.hash
    const modules = join(inFolder(project), 'kosten', 'node_modules', 'vite')
    await mkdir(modules, { recursive: true })
    await Promise.all(Array.from({ length: 2100 }, (_, index) => writeFile(join(modules, `${index}.js`), '')))
    const listed = only(await extensions.list(project), 'kosten')
    expect(listed?.state).toEqual({ kind: 'untrusted' })
    expect(listed?.hash).toBe(before)
  })
})
