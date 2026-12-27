/** Welche Verbindung der Nutzer je Ordner auf diesem Rechner bestätigt hat (azure-devops/02, ADR 0057). */
import * as v from 'valibot'
import { azureConnectionSchema, type AzureConnection } from '../../shared/azure-devops/connection'
import type { FolderRecords } from './folder-records'

const KEY = 'connection'
const schema = v.object({ ...azureConnectionSchema.entries, name: v.string() })

/**
 * `projectName`: wie der Dienst das Projekt bei der Prüfung nannte. Die Datei kann es anders schreiben oder seine Kennung
 * nennen. Der Name dient nur dem Vergleich und geht nie an `az`.
 */
export interface Confirmation {
  connection: AzureConnection
  projectName: string
}

export interface Confirmations {
  of(root: string): Promise<Confirmation | undefined>
  /** `undefined` vergisst die Bestätigung. `false`: nicht gespeichert. */
  set(root: string, confirmation: Confirmation | undefined): Promise<boolean>
}

export function createConfirmations(records: FolderRecords): Confirmations {
  return {
    async of(root) {
      const stored = v.safeParse(schema, await records.of(KEY, root))
      if (!stored.success) return undefined
      const { name, ...connection } = stored.output
      return { connection, projectName: name }
    },
    set: (root, confirmation) =>
      records.set(KEY, root, confirmation && { ...confirmation.connection, name: confirmation.projectName })
  }
}
