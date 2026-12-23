/**
 * Der Export im Haupt-Teil der Erweiterung (agent-driven-interactions/24): gemerkte Fassungen und Ansicht aus dem
 * Controller, PDF und PNG über den Port der Darstellung, das atomare Schreiben und der Speicherdialog über dem
 * Fenster. Die Wörter der Datei kommen aus dem Katalog der gerade gewählten Sprache.
 */
import { messages } from '../../../../shared/i18n/current'
import { exportWordsOf } from '../../../../shared/interactions/export/html'
import type { SystemHost } from '../../../host'
import { createInteractionExport } from '../../../interaction-frame'
import type { WindowConnection } from '../../../ports/connection'
import type { composeInteractions, InteractionPorts } from './parts'

interface ExportSources {
  ports: InteractionPorts
  /** Ohne Dialog gibt es keinen Export (`unavailable`). */
  system?: { dialog: Pick<SystemHost['dialog'], 'chooseSaveFile'> } | undefined
}

export function interactionExportOf(parts: ExportSources, core: ReturnType<typeof composeInteractions>) {
  const dialog = parts.system?.dialog
  const chooseTarget = dialog
    ? (page: WindowConnection, { name, extension }: { name: string; extension: string }) =>
        dialog.chooseSaveFile(page, { suggestedName: name, extension })
    : undefined
  return createInteractionExport<WindowConnection>({
    versions: (id) => core.controller.versions(id),
    viewOf: (id) => core.controller.viewOf(id),
    renderer: parts.ports.interactionExportRenderer?.(),
    files: parts.ports.interactionExportFiles?.(),
    chooseTarget,
    words: () => exportWordsOf(messages().interactionExport, messages().interactions),
    now: Date.now
  })
}
