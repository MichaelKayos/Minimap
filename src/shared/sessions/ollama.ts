/**
 * Ollama als eigener Anbieter (ADR 0029): nur nativer Chat (G1), nur der lokale Server `127.0.0.1` (G5).
 * Die Typen sehen Hauptprozess und Oberfläche; die Rohdaten des Servers bleiben im Adapter.
 */

/** Der Port, auf dem Ollama ohne eigene Einstellung hört (Einstellung `ollamaPort`, ollama-integration/09). */
export const OLLAMA_DEFAULT_PORT = 11434
export const OLLAMA_MAX_PORT = 65535

/** Wo es Ollama gibt (ollama-integration/08); der Katalog nennt nur das Wort des Knopfs. */
export const OLLAMA_DOWNLOAD_URL = 'https://ollama.com/download'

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
  /** Es denkt immer, „aus“ kennt es nicht (`thinking.values` ohne `false`): kein Schalter, `think` geht als `true` mit. */
  thinksAlways?: true | undefined
  contextLength: number | null
  /** Es läuft in der Ollama-Cloud: Der lokale Server reicht Verlauf und Dateien dorthin weiter. */
  cloud?: true | undefined
}

/**
 * Ob ein Modell nach seinem Namen in der Cloud läuft (`gpt-oss:120b-cloud`), solange der Server nichts gesagt hat. Er
 * selbst weiß es genau (`OllamaModel.cloud`); eine Kopie unter eigenem Namen erkennt nur er.
 */
export const isCloudName = (model: string): boolean => /[:-]cloud$/.test(model)

/** Die drei Zustände der Probe ohne Modellanfrage (Befund §1 und §6). */
export type OllamaAvailability = { state: 'ready'; version: string } | { state: 'not-running' | 'not-installed' }

/** Warum ein bereiter Server keine Modelliste gab (ollama-integration/09): `unreadable`, die Liste scheiterte. */
export const OLLAMA_MODELS_REASONS = ['unreadable'] as const

/**
 * Was die Einstellungen unter Anbieter von Ollama zeigen (ollama-integration/09): Zustand und, wenn bereit, die
 * Modelle; scheiterte nur die Liste, dazu `modelsReason`.
 */
export interface OllamaStatus {
  availability: OllamaAvailability
  models: OllamaModel[]
  modelsReason?: (typeof OLLAMA_MODELS_REASONS)[number] | undefined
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
