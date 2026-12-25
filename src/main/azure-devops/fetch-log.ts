/**
 * Wann ein Ordner auf diesem Rechner zuletzt abgerufen wurde (azure-devops/03). Der Zeitpunkt steht nicht in den Dateien:
 * Ein Abruf ohne Änderungen ändert so nichts im Repository. Er gilt nur für die Verbindung, mit der abgerufen wurde.
 */
import * as v from 'valibot'
import { azureConnectionSchema, sameConnection, type AzureConnection } from '../../shared/azure-devops/connection'
import type { BacklogState } from '../../shared/azure-devops/backlog'
import type { FolderRecords } from './folder-records'

const KEY = 'fetch'
const schema = v.object({ connection: azureConnectionSchema, at: v.number(), incomplete: v.boolean() })

export type FetchLog = ReturnType<typeof createFetchLog>

export function createFetchLog(records: FolderRecords) {
  return {
    async last(root: string, connection: AzureConnection): Promise<BacklogState['fetched']> {
      const stored = v.safeParse(schema, await records.of(KEY, root))
      if (!stored.success || !sameConnection(connection, stored.output.connection)) return undefined
      return { at: stored.output.at, incomplete: stored.output.incomplete }
    },
    save: (root: string, entry: v.InferOutput<typeof schema>) => records.set(KEY, root, entry)
  }
}
