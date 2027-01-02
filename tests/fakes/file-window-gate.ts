/** Das echte Tor für die Dateirouten des Fensters. Nur der Zugriff von außen und das Netz bleiben zu. */
import { explorerParts } from '@src/main/app/explorer-parts'
import { createPreviewFields } from '@src/main/app/preview-fields'
import { createImageResources } from '@src/main/page/image-resources'
import { createPreviewTickets } from '@src/main/explorer'
import { noViews } from './views'
import { vi } from 'vitest'
import { createAgentApiGate } from '@src/main/agent-api'
import { fileReadHandlers } from '@src/main/agent-api/files/read-handlers'
import { fileWatchHandlers } from '@src/main/agent-api/files/watch-handlers'
import { createFileReading } from '@src/main/explorer'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import type { EditorProfile } from '@src/main/ports/editor-profile'
import type { PreviewFields } from '@src/main/ports/preview-fields'
import type { PlatformId } from '@src/main/ports/host-platform'
import { fileReads } from '@src/shared/agent-api/operations/read-files'
import { fileWatches } from '@src/shared/agent-api/operations/watch-files'
import { servicesOf } from './agent-board'

interface Parts {
  files: EnvironmentFiles
  editor?: EditorProfile
  services?: ReturnType<typeof servicesOf>
  previewFields?: PreviewFields
  host?: PlatformId
}

export function fileWindowGate({ files, services = servicesOf({}), editor, previewFields, host = 'linux' }: Parts) {
  const fileReading = createFileReading({
    files,
    host,
    editor: editor ?? { readDraft: vi.fn(), confirmations: vi.fn() },
    rules: () => ({}),
    imageNetwork: async () => ({ reason: 'blocked' })
  })
  return createAgentApiGate({
    operations: [...fileReads, ...fileWatches] as const,
    handlers: {
      ...fileReadHandlers({ services, fileReading }),
      ...fileWatchHandlers({ services, files, previewFields })
    },
    access: { check: vi.fn(), peek: vi.fn(), onChange: () => ({ dispose() {} }) }
  }).forWindow
}

/** Die tatsächliche Verbindung von Vorschaufeldern und Explorer mit dem Tor eines Fensters. */
export function fileWindow(
  parts: Pick<Parameters<typeof explorerParts>[0], 'watcher' | 'log' | 'scopeOf' | 'registry'> &
    Pick<Parts, 'files' | 'editor' | 'host'> & {
      registry: Parameters<typeof createPreviewFields>[0]['registry']
      services: ReturnType<typeof servicesOf>
    }
) {
  const { files, scopeOf, registry, services } = parts
  const previewFields = createPreviewFields({ views: noViews, registry, previews: () => watch.previews })
  const gate = fileWindowGate({ ...parts, services, previewFields })
  const watch = explorerParts({
    ...parts,
    gate,
    images: createImageResources({ files, scopeOf, registry, rootsOf: () => [] }),
    previewTickets: createPreviewTickets()
  })
  return { ...watch, gate }
}
