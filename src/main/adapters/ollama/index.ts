/** Der Anbieter „Ollama“ mit seinen echten Teilen: HTTP zu `127.0.0.1` und die Suche nach der Installation. */
import { OLLAMA_DEFAULT_CONTEXT, OLLAMA_DEFAULT_PORT } from '../../../shared/sessions/ollama'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { PlatformId } from '../../ports/host-platform'
import type { ConversationDeps } from './conversation'
import { contextStore } from './context-store'
import { ollamaHttp } from './http'
import { ollamaInstalled } from './install'
import { ollamaProvider } from './provider'

interface OllamaChatParts {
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
  return ollamaProvider({
    api: ollamaHttp(port),
    installed: () => ollamaInstalled(system),
    chat: chat && {
      store: contextStore(chat.folder),
      files: chat.files,
      tools: chat.tools,
      contextLength: chat.contextLength ?? (() => OLLAMA_DEFAULT_CONTEXT),
      ended: chat.ended,
      promptText: chat.promptText
    }
  })
}
