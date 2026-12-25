/** Der Anbieter „Ollama“ mit seinen echten Teilen: HTTP zu `127.0.0.1` und die Suche nach der Installation. */
import { OLLAMA_DEFAULT_CONTEXT, OLLAMA_DEFAULT_PORT } from '../../../shared/sessions/ollama'
import type { AbsolutePath } from '../../../shared/brands'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { PlatformId } from '../../ports/host-platform'
import type { OllamaTurnsDeps } from './agent-turns'
import type { ConversationDeps } from './conversation'
import { contextStore, turnStore } from './context-store'
import { ollamaHttp } from './http'
import { ollamaInstalled } from './install'
import { ollamaProvider } from './provider'

/** Die Teile der Agenten-Turns (agent-inbox/61); Dateien, `num_ctx` und Texte teilen sie mit dem Chat. */
interface OllamaTurnParts {
  /** Der Ordner der Verläufe unter den App-Daten (`ollama-turns/`). */
  folder: string
  /** Ob es ein Gespräch der Inbox noch gibt; ein Verlauf ohne Gespräch wird gelöscht. */
  conversation: (cwd: AbsolutePath, threadId: string) => Promise<boolean>
  tools: OllamaTurnsDeps['tools']
}

interface OllamaChatParts {
  turns?: OllamaTurnParts | undefined
  /** Der Ordner der Kontextdateien unter den App-Daten (`ollama/`, G10). */
  folder: string
  files: Pick<EnvironmentFiles, 'readText'>
  /** Das Werkzeugregister je Arbeitsordner (ollama-integration/05, /10, /11). */
  tools: ConversationDeps['tools']
  /** `num_ctx` je Modell aus der Einstellung `ollamaContexts` (ollama-integration/09); Vorgabe 8192. */
  contextLength?: ((model: string) => number) | undefined
  /** Das Ende einer Session; ihre MCP-Server enden mit ihr (ollama-integration/11). */
  ended?: ConversationDeps['ended']
  /** Die Prompttexte in der Sprache der App (cli-aufrufe/21); ohne die englischen Vorgaben. */
  promptText?: ConversationDeps['promptText']
}

export function ollamaOn(system: PlatformId, port: () => number = () => OLLAMA_DEFAULT_PORT, chat?: OllamaChatParts) {
  const turns = chat?.turns && turnStore(chat.turns.folder, { conversation: chat.turns.conversation })
  void turns?.tidy()
  const contextLength = chat?.contextLength ?? (() => OLLAMA_DEFAULT_CONTEXT)
  return ollamaProvider({
    api: ollamaHttp(port),
    installed: () => ollamaInstalled(system),
    chat: chat && {
      store: contextStore(chat.folder),
      files: chat.files,
      tools: chat.tools,
      contextLength,
      ended: chat.ended,
      promptText: chat.promptText
    },
    turns: chat?.turns &&
      turns && {
        store: turns,
        files: chat.files,
        tools: chat.turns.tools,
        contextLength,
        promptText: chat.promptText
      }
  })
}
