import { jsonExtensions } from '@src/main/adapters/app-data/extension-profile'
/**
 * Die Routen des Entwicklermodus (erweiterungen/13, Q36; seit erweiterungen/32 der Kern-Erweiterung, ohne Schalter):
 * Stand mit der Angabe, ob das Fenster einen Ordner zeigt (dort gibt es „Neue Erweiterung…“); Wahl des Ordners einer
 * Erweiterung nur über den Ordnerdialog des Systems, nie als Pfad. Nach einer Wahl gilt die Ausnahme neu (`chosen`).
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { extensionDevelopment } from '@src/shared/contract/extension-development'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createExtensionDevelopment } from '@src/main/ipc/plugins/extension-development/development'
import { routeExtensionDevelopment } from '@src/main/ipc/plugins/extension-development/routes'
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
    data: jsonExtensions(memoryAppData().appData, { error: () => {} }),
    files: {
      readText: async (at: string, entry: string) =>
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
  const changed = vi.fn()
  const routes = routeHarness<Page>((router) =>
    routeExtensionDevelopment(router, development, registry, dialog, changed)
  )
  return { routes, dialog, development, changed }
}

describe('Entwicklermodus über den Vertrag', () => {
  it('ohne Wahl ohne Ordner; „hier“ heißt: Das Fenster zeigt einen Ordner; kein `set-on` mehr', async () => {
    const { routes } = harness(null)
    expect(await routes.call(extensionDevelopment.state, undefined, inProject)).toEqual({ here: true })
    expect(await routes.call(extensionDevelopment.state, undefined, onStartPage)).toEqual({ here: false })
    expect(Object.keys(extensionDevelopment)).toEqual(['state', 'chooseFolder'])
  })

  it('der Ordner einer Erweiterung kommt aus dem Dialog des Fensters', async () => {
    const { routes, dialog, development, changed } = harness(folder)
    expect(await routes.call(extensionDevelopment.chooseFolder, undefined, inProject)).toEqual({ folder })
    expect(dialog.chooseFolder).toHaveBeenCalledWith(inProject)
    // Die Ausnahme gilt sofort für den neuen Ordner (`exemptionChanged`, `refresh`).
    expect(changed).toHaveBeenCalledOnce()
    expect(await routes.call(extensionDevelopment.state, undefined, inProject)).toEqual({ folder, here: true })
    expect(await routes.call(extensionDevelopment.state, undefined, elsewhere)).toMatchObject({ here: true })
    expect(development.covers(project, '.minimap', 'extensions', 'kosten')).toBe(true)
  })

  it('abgebrochen oder kein Ordner einer Erweiterung (etwa ~/code): ein Grund, nichts gewählt', async () => {
    expect(await harness(null).routes.call(extensionDevelopment.chooseFolder, undefined, inProject)).toEqual({
      reason: 'cancelled'
    })
    for (const chosen of ['/home/ada/code', project, '/home/ada']) {
      const { routes, changed } = harness(chosen)
      expect(await routes.call(extensionDevelopment.chooseFolder, undefined, inProject)).toEqual({
        reason: 'not-extension-folder'
      })
      expect(await routes.call(extensionDevelopment.state, undefined, inProject)).toEqual({ here: true })
      expect(changed).not.toHaveBeenCalled()
    }
  })
})
