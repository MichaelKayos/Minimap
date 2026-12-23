/**
 * Die Daten der Kern-Erweiterung `system-monitor` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { monitor } from '../../contract/monitor'
import { withContract } from '../define'
import { systemMonitorPlugin } from './index'

export const systemMonitorWithContract = withContract(systemMonitorPlugin, { monitor })
