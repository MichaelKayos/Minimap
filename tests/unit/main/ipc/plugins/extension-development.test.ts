/**
 * Der Entwicklermodus der Nutzer-Erweiterungen (erweiterungen/13, Q25, Q36): ein Schalter und ein Entwicklungsordner,
 * den der Nutzer ausdrücklich wählt. Der Ordner ist genau der Ordner **einer** Erweiterung, mit `extension.json`:
 * `<umgebung>/.minimap/extensions/<id>` oder `userData/extensions/<id>`. Nur solange der Modus an ist, deckt er
 * genau diesen Ordner, nie die Ordner darunter oder daneben. Ein Ordner wie `~/code` mit vielen Repos hebt nichts
 * auf. Gespeichert in den Nutzerdaten.
 */
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { PathPlatform } from '@src/shared/path-containment'
import { APP_FILES } from '@src/main/ports/app-data'
import { createExtensionDevelopment } from '@src/main/ipc/plugins/extension-development'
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
  const options = { data: memory.appData, files: manifests(...withManifest), userFolder, platform: 'posix' as const }
  return { memory, development: createExtensionDevelopment(options) }
}

describe('Entwicklermodus und Entwicklungsordner', () => {
  it('ist ohne Datei aus und ohne Ordner', () => {
    const { development: one } = development()
    expect(one.state()).toEqual({ on: false })
    expect(one.folder()).toBeUndefined()
  })

  it('deckt genau den Ordner der Erweiterung, nur solange der Modus an ist', async () => {
    const { development: one, memory } = development()
    expect(await one.choose(folder)).toEqual({ folder })
    expect(one.covers(project, '.minimap', 'extensions', 'kosten')).toBe(false)
    expect(one.setOn(true)).toEqual({ saved: true })
    expect(one.folder()).toBe(folder)
    expect(one.covers(project, '.minimap', 'extensions', 'kosten')).toBe(true)
    expect(one.covers(project, '.minimap', 'extensions', 'andere')).toBe(false)
    expect(one.covers(project, '.minimap', 'extensions')).toBe(false)
    expect(one.covers(`${folder}/tief`)).toBe(false)
    expect(memory.files.get(APP_FILES.extensionDevelopment)).toEqual({ on: true, folder })
    one.setOn(false)
    expect(one.covers(project, '.minimap', 'extensions', 'kosten')).toBe(false)
    expect(one.state()).toEqual({ on: false, folder })
  })

  it('eine Erweiterung der Nutzerdaten: genau ihr Ordner', async () => {
    const { development: one } = development()
    const own = absolutePath(`${userFolder}/eigen`)
    expect(await one.choose(own)).toEqual({ folder: own })
    one.setOn(true)
    expect(one.covers(userFolder, 'eigen')).toBe(true)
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
    one.setOn(true)
    expect(one.covers(project, '.minimap', 'extensions', 'kosten')).toBe(false)
    expect(one.state()).toEqual({ on: true })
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
      data: memoryAppData().appData,
      files: manifests(windowsFolder),
      userFolder: absolutePath('C:\\Users\\ada\\AppData\\Roaming\\Minimap\\extensions'),
      platform
    })
    expect(await windows.choose(absolutePath('D:\\'))).toEqual({ reason: 'not-extension-folder' })
    expect(await windows.choose(absolutePath('C:\\Users\\ada\\code'))).toEqual({ reason: 'not-extension-folder' })
    expect(await windows.choose(windowsFolder)).toEqual({ folder: windowsFolder })
    windows.setOn(true)
    expect(windows.covers('c:\\users\\ada\\code\\kosten', '.minimap', 'extensions', 'kosten')).toBe(true)
    expect(windows.covers('C:\\Users\\ada\\code\\andere', '.minimap', 'extensions', 'kosten')).toBe(false)
  })

  it('liest eine fremde oder kaputte Datei als aus; ein gespeicherter weiter Ordner gilt nicht mehr', () => {
    expect(development({ on: 'ja', folder: 7 }).development.state()).toEqual({ on: false })
    expect(development({ on: true, folder: '/' }).development.folder()).toBeUndefined()
    expect(development({ on: true, folder: '/home/ada/code' }).development.state()).toEqual({ on: true })
    const unreadable = createExtensionDevelopment({
      data: failingAppData({ read: new Error('EIO'), write: new Error('EIO') }),
      files: manifests(),
      userFolder,
      platform: 'posix'
    })
    expect(unreadable.state()).toEqual({ on: false })
    expect(unreadable.setOn(true)).toEqual({ reason: 'failed' })
  })
})
