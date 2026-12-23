/**
 * Die Daten der Kern-Erweiterung `interactions` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { interactionAccess } from '../../contract/interaction-access'
import { interactionLinks } from '../../contract/interaction-links'
import { interactionPins } from '../../contract/interaction-pins'
import { interactionLibrary } from '../../contract/interaction-library'
import { interactionHandover } from '../../contract/interaction-handover'
import { interactionReport } from '../../contract/interaction-report'
import { interactionArchitecture } from '../../contract/interaction-architecture'
import { interactionExport } from '../../contract/interaction-export'
import { interactions } from '../../contract/interactions'
import { studioExchange } from '../../contract/studio-exchange'
import { styleRules } from '../../contract/style-rules'
import { withContract } from '../define'
import { interactionsPlugin } from './index'

export const interactionsWithContract = withContract(interactionsPlugin, {
  interactions,
  interactionAccess,
  interactionLinks,
  interactionPins,
  interactionLibrary,
  interactionHandover,
  interactionReport,
  interactionArchitecture,
  interactionExport,
  studioExchange,
  styleRules
})
