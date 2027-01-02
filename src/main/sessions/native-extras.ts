/* Dienste des Kerns, die beim Öffnen eines nativen Gesprächs zur Verfügung stehen. */
import type { NativeAgentProvider } from '../ports/native-agent-provider'
import type { ProjectStop } from '../../shared/cli-calls/types'
import type { InventoryReader } from '../ports/native-inventory'
import type { FolderFactsReader } from '../ports/native-folder-facts'
import type { NativeIndex } from '../ports/native-index'
import type { SessionEventSource } from './session-events'
import type { SessionRemains } from '../ports/session-remains'
import type { PromptTextOf } from '../../shared/prompts/text-of'
/** Was nur der Zusammenbau und einzelne Tests mitgeben: Index, Inventar, Ordnerangaben (57), die Quelle `session.*`. */
export interface NativeExtras {
  sessionRegister?: import('./session-service').SessionService | undefined
  /** Was außerhalb der Chats an ihnen hängt; in dieser Reihenfolge räumt es ein gelöschter Chat auf (remote-control/382). */
  remains?: readonly SessionRemains[] | undefined
  index?: NativeIndex | undefined
  readInventory?: InventoryReader | undefined
  readFolderFacts?: FolderFactsReader | undefined
  sessions?: Pick<SessionEventSource, 'watchNative'> | undefined
  /** Die Texte des Katalogs für die unabhängige Prüfung (cli-aufrufe/16). */
  promptText?: PromptTextOf | undefined
  /** Anbieter, die zur Laufzeit kommen und gehen: die weiteren Konten (mehrere-konten/04). */
  laterProvider?: ((id: string) => NativeAgentProvider | undefined) | undefined
  /** Warum das Konto im Projekt nicht gilt; nur für den Grund einer Ablehnung (mehrere-konten/19). */
  accountStop?: ((root: string, instanceId: string, cwd?: string) => ProjectStop | undefined) | undefined
}
