/** `connection.json` im Ordner (azure-devops/02): im Repository geteilt, nur Name der Organisation und Projekt. */
import type { AbsolutePath } from '../../shared/brands'
import {
  AZURE_FOLDER,
  CONNECTION_PATH,
  connectionText,
  readConnection,
  type AzureConnection
} from '../../shared/azure-devops/connection'
import type { EnvironmentFiles } from '../ports/environment-files'

/** Die Datei hat drei kurze Felder, und jeder Schritt eines Abrufs liest sie neu. Eine größere gilt als nicht lesbar. */
const FILE_BYTES = 64 * 1024

/** Was in der Datei steht; `version` fehlt, wenn es keine gibt. Eine ungültige Datei ist keine Verbindung. */
export interface StoredConnection {
  connection?: AzureConnection
  version?: string
}

export type ConnectionFiles = Pick<EnvironmentFiles, 'readText' | 'update' | 'makeFolder' | 'remove'>

export function connectionFile(files: ConnectionFiles, root: AbsolutePath) {
  return {
    /** `undefined`: Dort liegt etwas, das sich nicht lesen lässt. */
    async read(): Promise<StoredConnection | undefined> {
      const read = await files.readText(root, CONNECTION_PATH, { maxBytes: FILE_BYTES })
      if ('reason' in read) return read.reason === 'missing' ? {} : undefined
      const connection = readConnection(read.text)
      return { version: read.version, ...(connection && { connection }) }
    },
    /** Schreibt nur über den gelesenen Stand; zurück kommt die neue Version. */
    async write(connection: AzureConnection, over: string | undefined): Promise<string | undefined> {
      if (over === undefined) await files.makeFolder(root, AZURE_FOLDER, { parents: true })
      const expect = over === undefined ? 'absent' : { version: over }
      const written = await files.update(root, CONNECTION_PATH, () => connectionText(connection), { expect })
      return 'reason' in written ? undefined : written.version
    },
    /** Entfernt nur den gelesenen Stand. */
    async remove(version: string): Promise<boolean> {
      return (await files.remove(root, CONNECTION_PATH, { expect: { version } })) === 'removed'
    }
  }
}
