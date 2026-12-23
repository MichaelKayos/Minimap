/**
 * Speichert die Workflow-Konfiguration einer Umgebung (workflow-board/41): in
 * `.minimap/workflow.json`, wenn es die Datei gibt, und nur über den Stand
 * `hash`, den der Aufrufer gelesen hat; sonst lokal. Danach erfahren alle
 * Fenster der Umgebung den neuen Stand. Genutzt von „Workflow konfigurieren“
 * (`workflow.save-config`) und vom Import neuer Epics (workflow-board/60).
 */
import type { AbsolutePath } from '../../shared/brands'
import type { FileProblem } from '../../shared/file-problem'
import { processLanguage } from '../../shared/i18n/current'
import { adoptsConfigPrompts } from '../../shared/workflow/builtin-templates'
import type { WorkflowConfig, WorkflowConfigState } from '../../shared/workflow/model'
import { mergeTemplates } from '../../shared/workflow/templates'
import { saveWorkflowConfig } from './config-store'
import { localTemplates, publishConfig, workflowState } from './follow'
import { writeRepoConfig } from './repo-config'
import { readTemplateLists } from './templates'

type SaveParts = Parameters<typeof publishConfig>[0]

/**
 * `saved` mit dem Stand danach; `changed`: Die Datei im Repository ist seit
 * `hash` entstanden, verschwunden oder geändert und bleibt, wie sie ist (der
 * neue Stand ist schon an die Fenster gegangen); `failed` mit Grund.
 */
type SaveConfigOutcome = { kind: 'saved' | 'changed'; state: WorkflowConfigState } | ({ kind: 'failed' } & FileProblem)

/**
 * Kommen `prompt`, `featurePrompt` und `boardPrompt` noch in
 * `.minimap/workflow.json`? Nur solange sie Quelle sind: keine Datei-Vorlage
 * (Repo oder lokal) bietet einen Einstieg der Vorgaben an, die sie übernehmen
 * (`adoptsConfigPrompts`, session-templates/04, always-on-agents/05).
 */
export async function keepsConfigPrompts(parts: SaveParts, environmentPath: AbsolutePath): Promise<boolean> {
  const lists = await readTemplateLists(parts.files, environmentPath, localTemplates(parts))
  return adoptsConfigPrompts(mergeTemplates(lists.repo, lists.local))
}

/** Speichert `wanted`, wenn die Konfiguration noch den Stand `hash` hat (lokal: keiner). */
export async function saveConfigState(
  parts: SaveParts,
  environmentPath: AbsolutePath,
  wanted: WorkflowConfig,
  hash: string | undefined
): Promise<SaveConfigOutcome> {
  const before = await workflowState(parts, environmentPath)
  if (before.hash !== hash) {
    publishConfig(parts, environmentPath, before)
    return { kind: 'changed', state: before }
  }
  if (before.source === 'repo') {
    const written = await writeRepoConfig(
      parts.files,
      environmentPath,
      wanted,
      before.hash ?? '',
      await keepsConfigPrompts(parts, environmentPath)
    )
    const after = await workflowState(parts, environmentPath)
    if (written.kind === 'failed') return written
    publishConfig(parts, environmentPath, after)
    return { kind: written.kind === 'saved' ? 'saved' : 'changed', state: after }
  }
  saveWorkflowConfig(parts.boardConfig, environmentPath, wanted, processLanguage())
  const after = await workflowState(parts, environmentPath)
  // Alle Fenster dieser Umgebung lesen vom neuen Ordner.
  publishConfig(parts, environmentPath, after)
  return { kind: 'saved', state: after }
}
