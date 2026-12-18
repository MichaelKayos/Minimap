/**
 * Der Entwicklermodus für das Fenster (erweiterungen/13, Q25, Q36): Stand, Schalter und Wahl des Entwicklungsordners.
 * Der Ordner kommt nur aus dem Ordnerdialog des Systems für dieses Fenster und ist der Ordner einer Erweiterung;
 * `here` sagt, ob das Fenster einen Ordner zeigt (dort entstehen Erweiterungen aus der Vorlage „Neue Erweiterung“
 * unter `.minimap/extensions/<id>/`).
 */
import { extensionDevelopment } from '../../../shared/contract/extension-development'
import type { Disposable } from '../../ports/disposable'
import type { DialogHost } from '../../ports/host-dialog'
import type { WindowRegistry } from '../../ports/window-registry'
import type { UserExtensions } from '../plugins/user-extensions'
import type { AppRouter } from '../sender'

export function routeExtensionDevelopment(
  router: AppRouter,
  extensions: Pick<UserExtensions, 'development'>,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  dialog: Pick<DialogHost, 'chooseFolder'>
): Disposable {
  // Erst beim Aufruf gelesen: Die Routen halten ihre Teile nur, bis eine Anfrage kommt.
  const development = () => extensions.development
  return router.area(extensionDevelopment, {
    state: (_input, sender) => {
      const here = !!registry.environmentOf(sender)
      return { ...development().state(), here }
    },
    setOn: ({ on }) => development().setOn(on),
    chooseFolder: async (_input, sender) => {
      const chosen = await dialog.chooseFolder(sender)
      return chosen === null ? { reason: 'cancelled' } : development().choose(chosen)
    }
  })
}
