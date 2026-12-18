/**
 * Die Routen des Entwicklermodus (erweiterungen/13, Q36): Stand mit der Angabe, ob das Fenster einen Ordner zeigt
 * (dort gibt es „Neue Erweiterung…“); Schalter; Wahl des Ordners einer Erweiterung nur über den Ordnerdialog des
 * Systems, nie als Pfad.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { extensionDevelopment } from '@src/shared/contract/extension-development'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createExtensionDevelopment } from '@src/main/ipc/plugins/extension-development'
import { routeExtensionDevelopment } from '@src/main/ipc/routes/extension-development'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import { memoryAppData } from '@tests/fakes/app-data'

const project = absolutePath('/home/ada/code/kosten')
const folder = absolutePath('/home/ada/code/kosten/.minimap/extensions/kosten')
const inProject = fakePage(1)
const elsewhere = fakePage(2)
const onStartPage = fakePage(3)

function harness(chosen: string | null) {
  const development = createExtensionDevelopment({
    data: memoryAppData().appData,
    files: {
      readText: async (at, entry) =>
        at === folder && entry === 'extension.json' ? { text: '{}', version: 'v1' } : { reason: 'missing' as const }
    },
    userFolder: absolutePath('/home/ada/.config/Minimap/extensions'),
    platform: 'posix'
  })
  const registry = {
    environmentOf: (page: Page) =>
      page === inProject
        ? { path: project, name: 'kosten' }
        : page === elsewhere
          ? { path: absolutePath('/home/ada/code/fremd'), name: 'fremd' }
          : null
  }
  const dialog = { chooseFolder: vi.fn(async () => chosen) }
  const routes = routeHarness<Page>((router) => routeExtensionDevelopment(router, { development }, registry, dialog))
  return { routes, dialog, development }
}

describe('Entwicklermodus über den Vertrag', () => {
  it('ohne Wahl aus und ohne Ordner; „hier“ heißt: Das Fenster zeigt einen Ordner', async () => {
    const { routes } = harness(null)
    expect(await routes.call(extensionDevelopment.state, undefined, inProject)).toEqual({ on: false, here: true })
    expect(await routes.call(extensionDevelopment.state, undefined, onStartPage)).toEqual({ on: false, here: false })
  })

  it('der Ordner einer Erweiterung kommt aus dem Dialog des Fensters', async () => {
    const { routes, dialog, development } = harness(folder)
    expect(await routes.call(extensionDevelopment.chooseFolder, undefined, inProject)).toEqual({ folder })
    expect(dialog.chooseFolder).toHaveBeenCalledWith(inProject)
    expect(await routes.call(extensionDevelopment.setOn, { on: true }, inProject)).toEqual({ saved: true })
    expect(await routes.call(extensionDevelopment.state, undefined, inProject)).toEqual({
      on: true,
      folder,
      here: true
    })
    expect(await routes.call(extensionDevelopment.state, undefined, elsewhere)).toMatchObject({ here: true })
    expect(development.covers(project, '.minimap', 'extensions', 'kosten')).toBe(true)
  })

  it('abgebrochen oder kein Ordner einer Erweiterung (etwa ~/code): ein Grund, nichts gewählt', async () => {
    expect(await harness(null).routes.call(extensionDevelopment.chooseFolder, undefined, inProject)).toEqual({
      reason: 'cancelled'
    })
    for (const chosen of ['/home/ada/code', project, '/home/ada']) {
      const { routes } = harness(chosen)
      expect(await routes.call(extensionDevelopment.chooseFolder, undefined, inProject)).toEqual({
        reason: 'not-extension-folder'
      })
      expect(await routes.call(extensionDevelopment.state, undefined, inProject)).toEqual({ on: false, here: true })
    }
  })
})
