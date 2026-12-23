/**
 * Die Dateien der Interaktionsseiten unter den App-Daten (`InteractionProfile`): je Datei lesen und ändern, die Wahl
 * je Umgebung über `folderEntries`, die Fragen über `createInteractionStore`.
 */
import type { PathPlatform } from '../../../shared/path-containment'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import type { InteractionProfile, ProfileDocument } from '../../ports/interaction-profile'
import type { Logger } from '../../ports/logger'
import { folderEntries } from './folder-entries'
import { createInteractionStore } from './interaction-store'

/** Eine Datei der App-Daten als `ProfileDocument`. */
const profileDocument = (data: Pick<AppData, 'read' | 'update'>, file: AppFile): ProfileDocument => ({
  read: () => data.read(file),
  update: (change) => data.update(file, change)
})

export function jsonInteractions(
  data: AppData,
  log: Pick<Logger, 'error'>,
  platform: PathPlatform
): InteractionProfile {
  return {
    questions: (sameEnvironment) => createInteractionStore(data, Date.now, sameEnvironment),
    settings: folderEntries(data, APP_FILES.interactionSettings, { platform, log, name: 'interaction-settings' }),
    links: profileDocument(data, APP_FILES.interactionLinks),
    pins: profileDocument(data, APP_FILES.interactionPins),
    templates: profileDocument(data, APP_FILES.interactionTemplates),
    components: profileDocument(data, APP_FILES.interactionComponents),
    sessions: profileDocument(data, APP_FILES.interactionSessions)
  }
}
