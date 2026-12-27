/**
 * Die Daten der Kern-Erweiterung `inbox` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { inbox } from '../../contract/inbox'
import { inboxAccess } from '../../contract/inbox-access'
import { inboxArtifacts } from '../../contract/inbox-artifacts'
import { inboxExchange } from '../../contract/inbox-exchange'
import { inboxJobs } from '../../contract/inbox-jobs'
import { withContract } from '../define'
import { inboxPlugin } from './index'

export const inboxWithContract = withContract(inboxPlugin, {
  inbox,
  inboxAccess,
  inboxArtifacts,
  inboxExchange,
  inboxJobs
})
