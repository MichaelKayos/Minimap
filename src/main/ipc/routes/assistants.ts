/**
 * Der Dienst `assistants` des Kerns (erweiterungen/31, Entscheidung 2): Anbieter, Fenster, Dateien, Dialog, Bereich
 * je Fenster und das Leasing eines Terminals für Züge im Hintergrund. Der Workflow-Assistent (Kern) und die
 * Kern-Erweiterung `studio-assistants` nutzen ihn; `routeAll` baut ihn vor den Erweiterungen und gibt ihn ihnen als
 * `core.assistants`.
 */
import type { ScopeOf } from '../../page/connection-scope'
import type { AgentProvider } from '../../ports/agent-provider'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { DialogHost } from '../../ports/host-dialog'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Terminals } from '../../terminal'
import type { Prompts } from '../../prompts'
import type { PromptTextOf } from '../../../shared/prompts/text-of'

export interface Assistants {
  /** Der Anbieter der Assistenten; fehlt er, antworten sie `unavailable`. */
  provider: AgentProvider | undefined
  registry: Pick<WindowRegistry, 'environmentOf'>
  files: EnvironmentFiles
  dialog: Pick<DialogHost, 'message'>
  scopeOf: ScopeOf
  lease: Terminals['withBackgroundLease']
  /** Die Prompttexte der Studio-Wege und des Workflow-Assistenten (cli-aufrufe/22). */
  promptText: PromptTextOf
}

interface AssistantParts {
  assistantProvider?: AgentProvider | undefined
  registry: Pick<WindowRegistry, 'environmentOf'>
  files: EnvironmentFiles
  system: { dialog: Pick<DialogHost, 'message'> }
  scopes: { scopeOf: ScopeOf }
  terminals: Pick<Terminals, 'withBackgroundLease'>
  prompts: Pick<Prompts, 'filled'>
}

export function assistantsOf(parts: AssistantParts): Assistants {
  const { terminals } = parts
  return {
    provider: parts.assistantProvider,
    registry: parts.registry,
    files: parts.files,
    dialog: parts.system.dialog,
    scopeOf: parts.scopes.scopeOf,
    lease: (id, work) => terminals.withBackgroundLease(id, work),
    promptText: (id) => parts.prompts.filled(id)
  }
}
