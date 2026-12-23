/**
 * Die Daten der Kern-Erweiterung `design-studio` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { studio } from '../../contract/studio'
import { studioCheck } from '../../contract/studio-check'
import { studioDesignSystems } from '../../contract/studio-design-systems'
import { studioDev } from '../../contract/studio-dev'
import { studioHandoffs } from '../../contract/studio-handoffs'
import { studioNotes } from '../../contract/studio-notes'
import { withContract } from '../define'
import { designStudioPlugin } from './index'

export const designStudioWithContract = withContract(designStudioPlugin, {
  studio,
  studioNotes,
  studioHandoffs,
  studioCheck,
  studioDesignSystems,
  studioDev
})
