/**
 * Zu welchem Stand in Azure DevOps der Nutzer von Hand geänderte Dateien behalten hat (azure-devops/04, Entscheidung 23),
 * je Ordner auf diesem Rechner. Eine gemerkte Antwort lässt eine Datei nur stehen, nie überschreiben. Sie gilt für eine
 * Verbindung; wird eine bestätigt oder getrennt, vergisst `folder-records.ts` sie mit.
 */
import * as v from 'valibot'
import { azureConnectionSchema, sameConnection, type AzureConnection } from '../../shared/azure-devops/connection'
import type { FolderRecords } from './folder-records'

const KEY = 'kept'
const answerSchema = v.object({
  id: v.number(),
  /** Die Revision des Work Items, zu der die Frage kam. */
  revision: v.number(),
  change: v.picklist(['update', 'remove'])
})
const schema = v.object({ connection: azureConnectionSchema, items: v.array(answerSchema) })

export type KeptAnswer = v.InferOutput<typeof answerSchema>
export type KeptAnswers = ReturnType<typeof createKeptAnswers>

export function createKeptAnswers(records: FolderRecords) {
  return {
    /** Lässt sich nichts lesen, ist nichts gemerkt: Der Abruf fragt. */
    async of(root: string, connection: AzureConnection): Promise<KeptAnswer[]> {
      const stored = v.safeParse(schema, await records.of(KEY, root))
      return stored.success && sameConnection(connection, stored.output.connection) ? stored.output.items : []
    },
    /** Ersetzt alles Gemerkte des Ordners. `false`: nicht gespeichert; dann fragt der nächste Abruf wieder. */
    save: (root: string, connection: AzureConnection, items: readonly KeptAnswer[]): Promise<boolean> =>
      records.set(KEY, root, items.length > 0 ? { connection, items } : undefined)
  }
}
