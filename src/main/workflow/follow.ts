/**
 * Was die Fenster vom Board erfahren: Konfiguration, Vorlagen und gescheiterte
 * Verknüpfungen, nach einem eigenen Schreiben und nach einer Änderung von
 * außen (`followWorkflow`, reliability/10). Die Routen (`ipc/routes/workflow.ts`)
 * reichen nur weiter; die Zuhörer baut der Zusammenbau (`app/compose.ts`).
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import { workflow } from '../../shared/contract/workflow'
import { processLanguage } from '../../shared/i18n/current'
import type { WorkflowConfigState } from '../../shared/workflow/model'
import type { pendingLinks } from '../../shared/workflow/pending-links'
import { LOCAL_TEMPLATES_FOLDER, type TemplateFileOrigin } from '../../shared/workflow/templates'
import { publish } from '../page/publish'
import type { BoardConfig } from '../ports/board-config'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Logger } from '../ports/logger'
import type { Connection } from '../ports/connection'
import type { WindowRegistry } from '../ports/window-registry'
import { disposeAll } from '../lifecycle'
import type { Board } from './board'
import { workflowConfigState } from './repo-config'
import { readTemplateLists, type LocalTemplates } from './templates'

/** Was die Zuhörer des Boards brauchen (`followWorkflow`). Kommt aus dem Zusammenbau. */
interface FollowParts {
  files: EnvironmentFiles
  /** Das Board: Gedächtnis des Lesens, Warteschlange und Wächter der Fenster (architecture/94). */
  board: Board
  boardConfig: BoardConfig
  /** Wo die App ihre eigenen Dateien ablegt (`AppFiles.file`). */
  appFiles: { file(...parts: string[]): AbsolutePath }
  log: Logger
}

/** Dazu, wer nach einem eigenen Schreiben benachrichtigt wird: die Fenster mit ihren Umgebungen. */
interface PublishParts extends FollowParts {
  registry: Pick<WindowRegistry, 'environmentPages'>
}

/** Die lokalen Session-Vorlagen: neben der lokalen Workflow-Konfiguration (session-templates/03). */
const localTemplatesFolder = (parts: Pick<FollowParts, 'appFiles'>): string =>
  parts.appFiles.file(LOCAL_TEMPLATES_FOLDER)

/** Derselbe Ordner für den Datei-Port: im Benutzerdatenordner als Wurzel. */
export const localTemplates = (parts: Pick<FollowParts, 'appFiles'>): LocalTemplates => ({
  origin: 'local',
  root: parts.appFiles.file(),
  entry: childEntry(ROOT_ENTRY, LOCAL_TEMPLATES_FOLDER)
})

/** Die Konfiguration der Umgebung und woher sie kommt: `.minimap/workflow.json` oder die lokale (workflow-board/41). */
export const workflowState = (
  parts: Pick<FollowParts, 'boardConfig' | 'files'>,
  environmentPath: AbsolutePath
): Promise<WorkflowConfigState> =>
  workflowConfigState(parts.boardConfig, parts.files, environmentPath, processLanguage())

/** Nur die Konfiguration der Umgebung, ohne ihre Herkunft. */
export const workflowConfigOf = async (
  parts: Pick<FollowParts, 'boardConfig' | 'files'>,
  environmentPath: AbsolutePath
): Promise<WorkflowConfigState['config']> => (await workflowState(parts, environmentPath)).config

/** Liest die Vorlagen für ein Fenster und schickt sie ihm. */
async function publishTemplatesTo(
  parts: FollowParts,
  contents: Connection,
  environmentPath: AbsolutePath
): Promise<void> {
  const lists = await readTemplateLists(parts.files, environmentPath, localTemplates(parts))
  publish(contents, workflow.templatesChanged, lists)
}

/**
 * Nach einem eigenen Schreiben: Lokale Vorlagen gelten in allen Fenstern,
 * die aus dem Repository nur in den Fenstern dieser Umgebung.
 */
export function publishTemplates(parts: PublishParts, origin: TemplateFileOrigin, environmentPath: AbsolutePath): void {
  for (const { environment, page: contents } of parts.registry.environmentPages()) {
    if (origin === 'local' || environment.path === environmentPath) {
      void publishTemplatesTo(parts, contents, environment.path).catch((error: unknown) =>
        parts.log.error('Vorlagen lesen', error)
      )
    }
  }
}

function publishConfigTo(
  parts: FollowParts,
  contents: Connection,
  environmentPath: AbsolutePath,
  state: WorkflowConfigState
): void {
  if (contents.isClosed()) return
  publish(contents, workflow.configChanged, state)
  parts.board.watch.showWorkflow(environmentPath, state.config.root, contents)
}

/** Alle Fenster der Umgebung bekommen den neuen Stand und lesen vom Basisordner darin. */
export function publishConfig(parts: PublishParts, environmentPath: AbsolutePath, state: WorkflowConfigState): void {
  for (const { environment, page: contents } of parts.registry.environmentPages()) {
    if (environment.path !== environmentPath) continue
    publishConfigTo(parts, contents, environmentPath, state)
  }
}

/** Alle Fenster der Umgebung erfahren die gescheiterten Verknüpfungen. */
export function publishLinks(
  parts: Pick<PublishParts, 'registry'>,
  environmentPath: AbsolutePath,
  links: ReturnType<typeof pendingLinks>
): void {
  for (const { environment, page: contents } of parts.registry.environmentPages()) {
    if (environment.path === environmentPath) publish(contents, workflow.pendingLinksChanged, links)
  }
}

/**
 * Was von außen am Board geschieht, erfahren die Fenster: Die Zuhörer entstehen
 * im Zusammenbau (`app/compose.ts`, mit `own()`) und werden mit der App frei.
 */
export function followWorkflow(parts: FollowParts): Disposable {
  return disposeAll(
    [
      // `.minimap/workflow.json` hat sich geändert, auch durch git oder einen Editor: Das Fenster bekommt den neuen Stand.
      parts.board.watch.onRepoConfigChange((environmentPath, contents) => {
        void workflowState(parts, environmentPath)
          .then((state) => publishConfigTo(parts, contents, environmentPath, state))
          .catch((error: unknown) => parts.log.error('Konfiguration des Boards lesen', error))
      }),
      // Vorlagen von außen geändert: Das Fenster, dessen Wächter es sah, liest neu.
      parts.board.watch.onTemplatesChange(localTemplatesFolder(parts), (environmentPath, contents) => {
        void publishTemplatesTo(parts, contents, environmentPath).catch((error: unknown) =>
          parts.log.error('Vorlagen lesen', error)
        )
      })
    ],
    parts.log
  )
}
