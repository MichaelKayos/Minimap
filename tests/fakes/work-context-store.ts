import { workContextClient, type WorkContextStore } from '@src/main/ports/work-context-store'
import { workContextDatabase } from '@src/main/adapters/sqlite/work-context-worker'

/** Der Bestand der Arbeitsstände im Arbeitsspeicher: derselbe Code wie der Adapter, ohne Datei und Thread. */
export function memoryWorkContextStore(now: () => number = Date.now): WorkContextStore {
  const execute = workContextDatabase(':memory:')
  return workContextClient(async (request) => execute(structuredClone(request)), now)
}
