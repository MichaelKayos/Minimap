import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Der Entwicklermodus der Nutzer-Erweiterungen (erweiterungen/13, Q25, Q36): ein Entwicklungsordner, den der Nutzer
 * ausdrücklich wählt; seit erweiterungen/32 ohne eigenen Schalter (Kriterium 3: der Ordner kommt aus
 * `userData/extension-development.json`, ein altes `on` zählt nicht). Der Ordner ist genau der Ordner **einer**
 * Erweiterung, mit `extension.json`: `<umgebung>/.minimap/extensions/<id>` oder `userData/extensions/<id>`. Er deckt
 * genau diesen Ordner, nie die Ordner darunter oder daneben. Ein Ordner wie `~/code` mit vielen Repos hebt nichts auf.
 */
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { PathPlatform } from '@src/shared/path-containment'
import { APP_FILES } from '@src/main/ports/app-data'
import { createExtensionDevelopment } from '@src/main/ipc/plugins/extension-development/development'
import { failingAppData, memoryAppData } from '@tests/fakes/app-data'

const project = absolutePath('/home/ada/code/kosten')
const folder = absolutePath('/home/ada/code/kosten/.minimap/extensions/kosten')
const userFolder = absolutePath('/home/ada/.config/Minimap/extensions')

/** Ordner mit `extension.json`, wie der Port sie liest (der Ordner als Umgebung). */
const manifests = (...folders: string[]) => ({
  readText: async (at: string, entry: string) =>
    folders.includes(at) && entry === 'extension.json' ? { text: '{}', version: 'v1' } : { reason: 'missing' as const }
})

function development(initial?: unknown, withManifest: string[] = [folder, `${userFolder}/eigen`]) {
  const memory = memoryAppData(initial === undefined ? {} : { [APP_FILES.extensionDevelopment]: initial })
  const options = {
    data: jsonExtensions(memory.appData, { error: () => {} }),
    files: manifests(...withManifest),
    userFolder,
    platform: 'posix' as const
  }
  return { memory, development: createExtensionDevelopment(options) }
}

describe('Entwicklermodus und Entwicklungsordner', () => {
  it('ist ohne Datei ohne Ordner', () => {
    const { development: one } = development()
    expect(one.state()).toEqual({})
    expect(one.folder()).toBeUndefined()
  })

  it('deckt genau den Ordner der Erweiterung, gespeichert in ihrer eigenen Datei', async () => {
    const { development: one, memory } = development()
    expect(one.covers(project, '.minimap', 'extensions', 'kosten')).toBe(false)
    expect(await one.choose(folder)).toEqual({ folder })
    expect(one.folder()).toBe(folder)
    expect(one.coversExtension('kosten', project)).toBe(true)
    expect(one.coversExtension('kosten')).toBe(false)
    expect(one.covers(project, '.minimap', 'extensions', 'kosten')).toBe(true)
    expect(one.covers(project, '.minimap', 'extensions', 'andere')).toBe(false)
    expect(one.covers(project, '.minimap', 'extensions')).toBe(false)
    expect(one.covers(`${folder}/tief`)).toBe(false)
    expect(memory.files.get(APP_FILES.extensionDevelopment)).toEqual({ folder })
    expect(one.state()).toEqual({ folder })
  })

  it('ein altes `on` aus der Zeit vor erweiterungen/32 zählt nicht, der Ordner bleibt', () => {
    expect(development({ on: false, folder }).development.state()).toEqual({ folder })
    expect(development({ on: true }).development.state()).toEqual({})
  })

  it('eine Erweiterung der Nutzerdaten: genau ihr Ordner', async () => {
    const { development: one } = development()
    const own = absolutePath(`${userFolder}/eigen`)
    expect(await one.choose(own)).toEqual({ folder: own })
    expect(one.covers(userFolder, 'eigen')).toBe(true)
    expect(one.coversExtension('eigen')).toBe(true)
    expect(one.covers(userFolder, 'andere')).toBe(false)
  })

  it('~/code mit vielen Repos hebt nichts auf: kein Ordner einer Erweiterung', async () => {
    const { development: one } = development()
    for (const path of [
      '/home/ada/code',
      project,
      `${project}/.minimap/extensions`,
      '/home/ada',
      '/',
      'relativ/ordner',
      userFolder
    ])
      expect(await one.choose(path)).toEqual({ reason: 'not-extension-folder' })
    expect(one.covers(project, '.minimap', 'extensions', 'kosten')).toBe(false)
    expect(one.state()).toEqual({})
  })

  it('ohne extension.json ist es kein Ordner einer Erweiterung, auch an der richtigen Stelle', async () => {
    const { development: one } = development(undefined, [])
    expect(await one.choose(folder)).toEqual({ reason: 'not-extension-folder' })
    expect(await one.choose('/home/ada/code/kosten/.minimap/extensions/Kein Name')).toEqual({
      reason: 'not-extension-folder'
    })
  })

  it('folgt den Pfadregeln von platform, nicht denen des Rechners (Windows)', async () => {
    const windowsFolder = absolutePath('C:\\Users\\ada\\code\\kosten\\.minimap\\extensions\\kosten')
    const platform: PathPlatform = 'win32'
    const windows = createExtensionDevelopment({
      data: jsonExtensions(memoryAppData().appData, { error: () => {} }),
      files: manifests(windowsFolder),
      userFolder: absolutePath('C:\\Users\\ada\\AppData\\Roaming\\Minimap\\extensions'),
      platform
    })
    expect(await windows.choose(absolutePath('D:\\'))).toEqual({ reason: 'not-extension-folder' })
    expect(await windows.choose(absolutePath('C:\\Users\\ada\\code'))).toEqual({ reason: 'not-extension-folder' })
    expect(await windows.choose(windowsFolder)).toEqual({ folder: windowsFolder })
    expect(windows.covers('c:\\users\\ada\\code\\kosten', '.minimap', 'extensions', 'kosten')).toBe(true)
    expect(windows.covers('C:\\Users\\ada\\code\\andere', '.minimap', 'extensions', 'kosten')).toBe(false)
  })

  it('liest eine fremde oder kaputte Datei als ohne Ordner; ein gespeicherter weiter Ordner gilt nicht mehr', async () => {
    expect(development({ on: 'ja', folder: 7 }).development.state()).toEqual({})
    expect(development({ on: true, folder: '/' }).development.folder()).toBeUndefined()
    expect(development({ on: true, folder: '/home/ada/code' }).development.state()).toEqual({})
    const unreadable = createExtensionDevelopment({
      data: jsonExtensions(failingAppData({ read: new Error('EIO'), write: new Error('EIO') }), { error: () => {} }),
      files: manifests(),
      userFolder,
      platform: 'posix'
    })
    expect(unreadable.state()).toEqual({})
  })
})
