/**
 * Die Daten der Kern-Erweiterung `studio-assistants` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { ideation } from '../../contract/ideation'
import { interviews } from '../../contract/interviews'
import { personas } from '../../contract/personas'
import { researchPool } from '../../contract/research-pool'
import { withContract } from '../define'
import { studioAssistantsPlugin } from './index'

export const studioAssistantsWithContract = withContract(studioAssistantsPlugin, {
  interviews,
  ideation,
  personas,
  researchPool
})
