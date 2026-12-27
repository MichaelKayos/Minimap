/**
 * Die Daten der Kern-Erweiterung `azure-devops` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { azureDevOps } from '../../contract/azure-devops'
import { withContract } from '../define'
import { azureDevOpsPlugin } from './index'

export const azureDevOpsWithContract = withContract(azureDevOpsPlugin, { azureDevOps })
