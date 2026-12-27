import type { SessionId } from '../../shared/brands'
import type { NativeEntry } from './native-history'
import type { SessionStorage, StorageReply } from './session-storage'

type Files = ReadonlyMap<string, Uint8Array>
type Result<T> = Promise<StorageReply<T>>

/** Die Sicherung gehört zum gelesenen Stand. Die Probe darf das Ziel nie verändern. */
interface Backup {
  location: string
  restoreCopy(): Result<Files>
  openStage(): Result<SessionStorage>
}

export interface MigrationSource {
  entries: NativeEntry[]
  origins: Record<string, SessionId>
}

export interface MigrationProfile {
  decode(files: Files): StorageReply<MigrationSource>
  target: SessionStorage
  exists: boolean
  read(): Result<Files>
  backup(files: Files): Result<Backup>
}

/** Hält die Sperre während des gesamten Laufs und schließt das Ziel vor der Freigabe.
 * Den isolierten Zwischenbestand schließt der Aufrufer. */
export type SessionMigration = (run: (profile: MigrationProfile) => Result<string>) => Result<string>
