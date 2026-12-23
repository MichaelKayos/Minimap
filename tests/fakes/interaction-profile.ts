/** Die Dateien der Interaktionsseiten über App-Daten im Speicher, wie `jsonProfile` sie baut. */
import { jsonInteractions } from '@src/main/adapters/app-data/interaction-profile'
import type { AppData } from '@src/main/ports/app-data'
import type { InteractionProfile } from '@src/main/ports/interaction-profile'
import type { Logger } from '@src/main/ports/logger'
import type { PathPlatform } from '@src/shared/path-containment'

export const interactionProfileOf = (
  data: AppData,
  log: Pick<Logger, 'error'> = { error: () => undefined },
  platform: PathPlatform = 'posix'
): InteractionProfile => jsonInteractions(data, log, platform)
