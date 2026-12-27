/**
 * Die Dateien der Interaktionsseiten unter den App-Daten (`InteractionProfile`): je Datei lesen und ändern, die Wahl
 * je Umgebung über `folderEntries`, die Fragen über `createInteractionStore`.
 */
import type { PathPlatform } from '../../../shared/path-containment'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { FolderDocument, InteractionProfile, WatchedFolderDocument } from '../../ports/interaction-profile'
import type { Logger } from '../../ports/logger'
import { folderEntries } from './folder-entries'
import { createInteractionStore } from './interaction-store'
import { profileDocument } from './profile-document'

/** Meldet jede geschriebene Änderung; eine gescheiterte ändert nichts. */
function watched(entries: FolderDocument): WatchedFolderDocument {
  const listeners = new Set<() => void>()
  return {
    read: entries.read,
    update(environmentPath, change) {
      const refused = entries.update(environmentPath, change)
      if (!refused) for (const listener of [...listeners]) listener()
      return refused
    },
    onChange(listener) {
      const entry = () => listener()
      listeners.add(entry)
      return { dispose: () => void listeners.delete(entry) }
    }
  }
}

export function jsonInteractions(
  data: AppData,
  log: Pick<Logger, 'error'>,
  platform: PathPlatform
): InteractionProfile {
  return {
    questions: (sameEnvironment) => createInteractionStore(data, Date.now, sameEnvironment),
    settings: watched(
      folderEntries(data, APP_FILES.interactionSettings, { platform, log, name: 'interaction-settings' })
    ),
    links: profileDocument(data, APP_FILES.interactionLinks),
    pins: profileDocument(data, APP_FILES.interactionPins),
    templates: profileDocument(data, APP_FILES.interactionTemplates),
    components: profileDocument(data, APP_FILES.interactionComponents)
  }
}
