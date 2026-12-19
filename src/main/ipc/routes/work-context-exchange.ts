/**
 * Anfragen der Austauschfassung (M15, Ticket 67). Es zählt nur der Ordner des Fensters; ein Fenster
 * handelt als Nutzer. Die Arbeitskopie prüft der Dienst an den Zuordnungen; eine offene Vorschau prüft der
 * Dienst beim Schreiben neu. Ein Import (Ticket 68) meldet seine Revision wie jede Änderung.
 */
import { workContextExchange as entries } from '../../../shared/contract/work-context-exchange'
import { workContexts as contextEntries } from '../../../shared/contract/work-contexts'
import { publish } from '../../page/publish'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { WorkContexts } from '../../work-contexts'
import type { AppRouter } from '../sender'
import { windowEnvironment } from './work-contexts'

export function routeWorkContextExchange(
  router: AppRouter,
  contexts: WorkContexts,
  registry: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>
): Disposable {
  const inWindow = windowEnvironment(registry)
  /** Eine übernommene Revision melden wie jede andere Änderung; offene Ansichten lesen neu. */
  function imported(id: string, reply: Awaited<ReturnType<WorkContexts['importApply']>>) {
    if ('value' in reply && reply.value.kind === 'imported')
      for (const { page } of registry.environmentPages())
        publish(page, contextEntries.changed, { id, revision: reply.value.revision })
    return reply
  }
  return router.area(entries, {
    preview: ({ id, checkoutId, selection }, sender) =>
      inWindow(sender, (folder) => contexts.exportPreview(folder, id, checkoutId, selection)),
    write: ({ id, checkoutId, selection, expect, decisions, withdraw }, sender) =>
      inWindow(sender, (folder) =>
        contexts.exportWrite(folder, id, checkoutId, selection, expect, { decisions, withdraw })
      ),
    importPreview: ({ id, checkoutId }, sender) =>
      inWindow(sender, (folder) => contexts.importPreview(folder, id, checkoutId)),
    importApply: ({ id, checkoutId, ...input }, sender) =>
      inWindow(sender, async (folder) => imported(id, await contexts.importApply(folder, id, checkoutId, input)))
  })
}
