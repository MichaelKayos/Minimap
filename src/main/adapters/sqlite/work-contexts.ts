import workerPath from './work-context-worker?modulePath'
import { workContextClient, type WorkContextRequest, type WorkContextStore } from '../../ports/work-context-store'
import { serialWorker } from './thread'

/** Der Bestand der Arbeitsstände in `path` (Nutzerdatenordner); die Datei entsteht mit der ersten Anfrage. */
export function createSqliteWorkContexts(path: string, source = workerPath): WorkContextStore {
  return workContextClient(serialWorker<WorkContextRequest>(source, { workContextDatabase: path }))
}
