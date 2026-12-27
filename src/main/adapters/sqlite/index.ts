import workerPath from './worker?modulePath'
import { storageClient, type SessionStorage, type StorageRequest } from '../../ports/session-storage'
import { serialWorker } from './thread'

/** Nur für ausdrücklich gewählte Bestände. Das Öffnen löst keine Migration aus. */
export function createSqliteStorage(path: string, source = workerPath): SessionStorage {
  return storageClient(serialWorker<StorageRequest>(source, { sessionDatabase: path }))
}
