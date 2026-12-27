/**
 * Die Daten der Kern-Erweiterung `pull-requests` samt ihrem Vertrag, für Haupt, Preload und
 * `src/shared/contract/index.ts`. Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche
 * landen (`npm run budget`).
 */
import { pullRequests } from '../../contract/pull-requests'
import { withContract } from '../define'
import { pullRequestsPlugin } from './index'

export const pullRequestsWithContract = withContract(pullRequestsPlugin, { pullRequests })
