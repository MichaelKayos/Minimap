/**
 * Der Entwicklermodus für das Fenster (erweiterungen/13, Q25, Q36; seit erweiterungen/32 Routen der Kern-Erweiterung
 * `extension-development`): Stand und Wahl des Entwicklungsordners. Der Ordner kommt nur aus dem Ordnerdialog des
 * Systems für dieses Fenster und ist der Ordner einer Erweiterung; `here` sagt, ob das Fenster einen Ordner zeigt (dort
 * entstehen Erweiterungen aus der Vorlage „Neue Erweiterung“ unter `.minimap/extensions/<id>/`). Nach einer Wahl gilt
 * die Ausnahme von der Vertrauensfrage für den neuen Ordner (`chosen`).
 */
import { extensionDevelopment } from '../../../../shared/contract/extension-development'
import type { Disposable } from '../../../ports/disposable'
import type { DialogHost } from '../../../ports/host-dialog'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { AppRouter } from '../../sender'
import type { ExtensionDevelopment } from './development'

export function routeExtensionDevelopment(
  router: AppRouter,
  development: Pick<ExtensionDevelopment, 'state' | 'choose'>,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  dialog: Pick<DialogHost, 'chooseFolder'>,
  chosen: () => void
): Disposable {
  return router.area(extensionDevelopment, {
    state: (_input, sender) => ({ ...development.state(), here: !!registry.environmentOf(sender) }),
    chooseFolder: async (_input, sender) => {
      const picked = await dialog.chooseFolder(sender)
      if (picked === null) return { reason: 'cancelled' }
      const result = await development.choose(picked)
      if ('folder' in result) chosen()
      return result
    }
  })
}
