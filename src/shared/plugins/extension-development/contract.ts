/**
 * Die Daten der Kern-Erweiterung `extension-development` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { extensionDevelopment } from '../../contract/extension-development'
import { withContract } from '../define'
import { extensionDevelopmentPlugin } from './index'

export const extensionDevelopmentWithContract = withContract(extensionDevelopmentPlugin, { extensionDevelopment })
