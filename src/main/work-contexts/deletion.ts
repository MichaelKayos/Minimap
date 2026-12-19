/**
 * Endgültiges Löschen je Fenster (M15, Ticket 72; D38, D39, ADR 0028). Nur der Nutzer löscht: Diese
 * Methoden hängen am Dienst selbst, nicht am Zugang eines Empfängers. Archivieren und Wiederherstellen
 * bleiben im Lebenszyklus (57) und sind davon getrennt. Exportierte Dateien (67) bleiben liegen; der
 * Umfang nennt jede, die an ihrem erfassten Ziel noch liegt. Gelesen wird nur, nie gelöscht.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY } from '../../shared/brands'
import type { DeletionScope, ExportTarget, StoreInfo } from '../../shared/work-contexts/deletion'
import { EXCHANGE_FOLDER, exchangeFileName } from '../../shared/work-contexts/exchange-format'
import type { WorkContextAccess } from '../../shared/work-contexts/model'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { WorkContextStore } from '../ports/work-context-store'

type Access<T> = Promise<WorkContextAccess<T>>
type Refusal = Exclude<WorkContextAccess<never>, { value: never }>
type DeletionFiles = Pick<EnvironmentFiles, 'resolve'>

export interface WorkContextDeletion {
  /** Was die Löschung entfernen würde und welche exportierten Dateien bleiben; liest nur. */
  deletionScope(environment: string, id: string): Access<DeletionScope>
  /** Löscht endgültig, wenn der bestätigte Umfang noch gilt; sonst `stale`. Dateien bleiben. */
  deleteContext(environment: string, id: string, scope: DeletionScope): Access<true>
  /** Platzbedarf des Bestands und erneut Gelöschtes nach einer Rücksicherung (S-60, S-61); liest nur. */
  storeInfo(environment: string): Access<StoreInfo>
}

const rootSchema = v.pipe(v.string(), v.nonEmpty(), v.brand('AbsolutePath'))

/** Die exportierte Datei, wenn sie am Ziel als Datei liegt (kein Verweis); sonst keine. */
async function exportedFile(files: DeletionFiles, id: string, target: ExportTarget): Promise<string[]> {
  const root = v.safeParse(rootSchema, target.path)
  const entry = childEntry(ROOT_ENTRY, ...EXCHANGE_FOLDER, exchangeFileName(id))
  if (!root.success || !entry) return []
  const resolved = await files.resolve(root.output, entry).catch(() => undefined)
  return resolved?.kind === 'entry' && resolved.target === resolved.path ? [resolved.path] : []
}

export function deletionMethods(
  store: Pick<WorkContextStore, 'deletionScope' | 'deleteContext' | 'exportTargets' | 'storeInfo'>,
  projectOf: (environment: string) => Promise<{ projectId: string } | Refusal>,
  files?: DeletionFiles
): WorkContextDeletion {
  return {
    async deletionScope(environment, id) {
      const project = await projectOf(environment)
      if ('reason' in project) return project
      const scope = await store.deletionScope(project.projectId, id)
      if (!('value' in scope) || !files) return scope
      const targets = await store.exportTargets(project.projectId, id)
      if (!('value' in targets)) return scope
      const found = (await Promise.all(targets.value.map((target) => exportedFile(files, id, target)))).flat()
      return { value: { ...scope.value, files: [...new Set(found)] } }
    },
    async deleteContext(environment, id, scope) {
      const project = await projectOf(environment)
      return 'reason' in project ? project : store.deleteContext(project.projectId, id, scope)
    },
    async storeInfo(environment) {
      const project = await projectOf(environment)
      return 'reason' in project ? project : store.storeInfo()
    }
  }
}
