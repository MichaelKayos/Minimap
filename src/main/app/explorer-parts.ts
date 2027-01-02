/**
 * Datei- und Vorschau-Abos je Fenster. Ordnern und Dateien folgt der Dienst `fileWatching` je Umgebung
 * (dateien/95). Die Wächter von Branch und Checkout besitzt die feste Erweiterung Git (architecture/130).
 */
import { createExplorerWatch, createPreviewWatch, type FileWatchingOf } from '../explorer'
import { fileWatchFolder } from '../../shared/agent-api/operations/watch-files'
import {
  followWindow,
  windowServices,
  type WindowServiceParts,
  type AgentOperationParts
} from '../ipc/routes/agent-operations'
import { createEnvironmentFile } from '../environment'

type PreviewParts = Parameters<typeof createPreviewWatch>[0]
type WatchParts = WindowServiceParts &
  AgentOperationParts &
  Parameters<typeof createEnvironmentFile>[0] &
  Pick<PreviewParts, 'images'> & { previewTickets: PreviewParts['tickets'] }

export function explorerParts({
  gate,
  services,
  registry,
  files,
  watcher,
  scopeOf,
  log,
  images,
  previewTickets
}: WatchParts) {
  const follow = followWindow({ gate, registry, scopeOf }, fileWatchFolder)
  const inWindow = windowServices({ services, registry })
  const watchingOf: FileWatchingOf = (page, signal) => {
    const here = inWindow(page)
    const service = 'reason' in here ? here : here.until(signal, 'fileWatching')
    return 'reason' in service ? undefined : service
  }
  return {
    explorers: createExplorerWatch({
      scopeOf,
      watchingOf: (page) => ({
        folder: (folder, on) => follow({ path: folder }, page, on, () => on({ folder }))
      })
    }),
    environmentFile: createEnvironmentFile({ files, watcher, scopeOf, log }),
    previews: createPreviewWatch({ watchingOf, images, scopeOf, tickets: previewTickets })
  }
}
