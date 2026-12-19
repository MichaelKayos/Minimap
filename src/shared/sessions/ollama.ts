/**
 * Ollama als eigener Anbieter (ADR 0029): nur nativer Chat (G1), nur der lokale Server `127.0.0.1` (G5).
 * Die Typen sehen Hauptprozess und Oberfläche; die Rohdaten des Servers bleiben im Adapter.
 */

/** Der Port, auf dem Ollama ohne eigene Einstellung hört (Einstellung `ollamaPort`, ollama-integration/09). */
export const OLLAMA_DEFAULT_PORT = 11434
export const OLLAMA_MAX_PORT = 65535

/** `num_ctx` ohne eigene Einstellung (G7); je Modell änderbar in `ollamaContexts` (ollama-integration/09). */
export const OLLAMA_DEFAULT_CONTEXT = 8192
export const OLLAMA_MIN_CONTEXT = 512
export const OLLAMA_MAX_CONTEXT = 1_048_576
/** Höchstlänge eines Modellnamens in den Einstellungen; lange Namen von Hugging Face passen. */
export const OLLAMA_MODEL_NAME_MAX = 300

/**
 * Ein lokales Modell, das chatten kann. `tools` und `thinking` gelten nur, wenn der Server sie ausdrücklich meldet;
 * `contextLength` ist der Kontext laut Modell, nicht der des geladenen Servers (Befund §2: dort oft 4096).
 */
export interface OllamaModel {
  name: string
  /** Größe auf der Platte in Byte. */
  size: number
  tools: boolean
  thinking: boolean
  contextLength: number | null
}

/** Die drei Zustände der Probe ohne Modellanfrage (Befund §1 und §6). */
export type OllamaAvailability = { state: 'ready'; version: string } | { state: 'not-running' | 'not-installed' }

/** Was die Einstellungen unter Anbieter von Ollama zeigen (ollama-integration/09): Zustand und, wenn bereit, die Modelle. */
export interface OllamaStatus {
  availability: OllamaAvailability
  models: OllamaModel[]
}

/** `num_ctx` für ein Modell: die eigene Einstellung, sonst 8192 (G7). */
export function ollamaContextOf(contexts: Readonly<Record<string, number>>, model: string): number {
  return Object.hasOwn(contexts, model) ? (contexts[model] ?? OLLAMA_DEFAULT_CONTEXT) : OLLAMA_DEFAULT_CONTEXT
}

/**
 * Das Standardmodell für neue Ollama-Sessions (G23): die Wahl für diesen Ordner vor der für alle Ordner; `null`,
 * wenn keine getroffen ist. Ob das Modell noch installiert ist, prüft erst der Start.
 */
export function ollamaModelOf(
  values: { ollamaModel: string | null; ollamaFolderModels: Readonly<Record<string, string>> },
  folder: string | undefined
): string | null {
  const here = folder !== undefined && Object.hasOwn(values.ollamaFolderModels, folder)
  return (here ? values.ollamaFolderModels[folder] : undefined) ?? values.ollamaModel
}
