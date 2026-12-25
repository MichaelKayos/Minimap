/**
 * Vertrag für Ollama in den Einstellungen unter Anbieter (ollama-integration/09, G23): Zustand mit Version und die
 * Modelle mit Fähigkeiten und Kontext laut Modell. Port, Standardmodell und Kontext je Modell sind Einstellungen
 * (`ollamaPort`, `ollamaModel`, `ollamaFolderModels`, `ollamaContexts`) und gehen über `settings.set`.
 */
import * as v from 'valibot'
import { OLLAMA_MODELS_REASONS, type OllamaStatus } from '../sessions/ollama'
import { nativeSessionId } from '../sessions/native-values'
import { none, request, schemaOf } from './define'

const availability = v.variant('state', [
  v.object({ state: v.literal('ready'), version: v.string() }),
  v.object({ state: v.picklist(['not-running', 'not-installed']) })
])

const model = v.object({
  name: v.string(),
  size: v.number(),
  tools: v.boolean(),
  thinking: v.boolean(),
  thinksAlways: v.optional(v.literal(true)),
  contextLength: v.nullable(v.number()),
  cloud: v.optional(v.literal(true))
})

const status = schemaOf<OllamaStatus>()(
  v.object({ availability, models: v.array(model), modelsReason: v.optional(v.picklist(OLLAMA_MODELS_REASONS)) })
)

export const ollama = {
  /** Fragt den lokalen Server jedes Mal neu; ohne Server keine Modelle. */
  status: request('ollama.status', { in: none, out: status, reads: true }),
  /**
   * Der Systemprompt des letzten Laufs einer Session für die Session-Details (G17); `null` ohne Lauf und für eine
   * Session, die nicht zur Umgebung des Fensters gehört (kosten/23).
   */
  prompt: request('ollama.prompt', { in: nativeSessionId, out: v.nullable(v.string()), reads: true })
}
