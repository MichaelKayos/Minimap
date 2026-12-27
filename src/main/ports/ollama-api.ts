/**
 * Naht „Ollama-API“: die HTTP-Schnittstelle des lokalen Ollama-Servers (ADR 0029, nur `127.0.0.1`, G5).
 * Umgesetzt in `adapters/ollama/http.ts`; der Ersatz für Tests steht in `tests/fakes/ollama-api.ts`.
 * Die Antworten sind schon geprüft: Rohdaten verlassen den Adapter nicht.
 */
import type { SessionId } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { OllamaAvailability, OllamaModel } from '../../shared/sessions/ollama'

/**
 * Warum ein Aufruf nicht ging. `server-unreachable`: Verbindung abgelehnt (läuft nicht); `server-gone`: Verbindung
 * brach nach dem Aufbau ab (etwa Speichermangel, Befund §4); `signed-out` und `rate-limited`:
 * Ein Modell der Ollama-Cloud braucht eine Anmeldung (401) oder ist am Limit (429); `rejected`: ein anderer HTTP-Fehler. Entschieden wird
 * nach Status und Fähigkeiten, nie nach dem frei formulierten Fehlertext des Servers.
 */
export type OllamaReason =
  | 'server-unreachable'
  | 'server-gone'
  | 'timeout'
  | 'canceled'
  | 'model-missing'
  | 'signed-out'
  | 'rate-limited'
  | 'rejected'
  | 'invalid-reply'

export type OllamaReply<T> = { value: T } | Refused<OllamaReason>

/** Nur bekannte Fähigkeiten; unbekannte Werte fallen beim Lesen weg und bleiben damit gesperrt. */
export type OllamaCapability = 'completion' | 'tools' | 'thinking' | 'vision'

/** Ein Eintrag aus `GET /api/tags`. Ältere Server melden dort keine Fähigkeiten. */
export interface OllamaTag {
  name: string
  size: number
  capabilities?: OllamaCapability[]
  contextLength?: number
  /** Das Modell läuft in der Ollama-Cloud, nicht auf diesem Rechner. */
  cloud?: true
}

/** Aus `POST /api/show`: maßgeblich für Fähigkeiten und Kontext laut Modell. */
export interface OllamaShow {
  capabilities: OllamaCapability[]
  contextLength?: number
  cloud?: true
  /** Das Modell kann nur mit Denken (`thinking.values` nennt kein `false`). */
  thinksAlways?: true
}

/** Ein Werkzeugaufruf des Modells: vollständig in einem Stück, `arguments` als Objekt (Befund §3). */
export interface OllamaToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
}

/** Eine Nachricht im Verlauf, den Minimap selbst hält (G10). */
export interface OllamaMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  thinking?: string | undefined
  toolCalls?: OllamaToolCall[] | undefined
  toolCallId?: string | undefined
  toolName?: string | undefined
  /** Bilder in base64, aus `view_image`; nur an ein Modell mit `vision`. */
  images?: string[] | undefined
}

/** Ein Werkzeug für das Modell, als `{type: 'function', function}` gesendet. */
export interface OllamaTool {
  name: string
  description: string
  parameters: object
}

/** `POST /api/chat` mit `stream: true`. Ohne `tools` gehen keine Werkzeuge mit (G6), ohne `think` kein Feld. */
export interface OllamaChatRequest {
  model: string
  messages: OllamaMessage[]
  tools?: OllamaTool[]
  think?: boolean
  /** Das JSON Schema der Antwort (`format`); nur ohne `tools`. */
  format?: object
  /** Als `options.num_ctx`: Ohne lädt Ollama oft nur 4096 (Befund §2, G7). */
  contextLength: number
}

/** Ein Stück des NDJSON-Streams. Ein Werkzeugaufruf kommt vollständig in einem Stück (Befund §3). */
export type OllamaChatPart =
  | { kind: 'text'; text: string }
  | { kind: 'thinking'; text: string }
  | ({ kind: 'tool-call' } & OllamaToolCall)

/**
 * Der Abschluss des Streams. `length`: Die Antwort stieß an `num_ctx` (Ollama meldet `done_reason: "length"`);
 * jeder andere Grund des Servers zählt als `stop`.
 */
export interface OllamaChatDone {
  doneReason: 'stop' | 'length'
  promptTokens: number
  outputTokens: number
}

export interface OllamaApi {
  /** `GET /api/version`, mit kurzem Zeitlimit. Lädt kein Modell. */
  version(signal?: AbortSignal): Promise<OllamaReply<string>>
  /** `GET /api/tags`. Lädt kein Modell; einzelne ungültige Einträge fallen weg. */
  tags(signal?: AbortSignal): Promise<OllamaReply<OllamaTag[]>>
  /** `POST /api/show`. Lädt kein Modell. */
  show(model: string, signal?: AbortSignal): Promise<OllamaReply<OllamaShow>>
  /**
   * `POST /api/chat`: streamt die Antwort Stück für Stück an `part` und endet mit dem Abschluss oder einem Grund.
   * `signal` schließt die Verbindung, Ollama bricht dann ab (`canceled`). Bricht die Verbindung mitten im Stream,
   * kommt `server-gone` (Befund §4). Ein HTTP-Fehler außer 404 ist `rejected`; was er heißt, entscheidet der Aufrufer
   * nach den Fähigkeiten des Modells, nie nach dem Text.
   */
  chat(
    request: OllamaChatRequest,
    signal: AbortSignal,
    part: (chunk: OllamaChatPart) => void
  ): Promise<OllamaReply<OllamaChatDone>>
}

/**
 * Was die Einstellungen unter Anbieter von Ollama lesen (ollama-integration/09): die Probe ohne Modellanfrage und die
 * Modelle mit Fähigkeiten. Umgesetzt von `ollamaOn` in `adapters/ollama/index.ts`.
 */
export interface OllamaProbe {
  availability(signal?: AbortSignal): Promise<OllamaAvailability>
  models(signal?: AbortSignal): Promise<OllamaReply<OllamaModel[]>>
  /** Der Systemprompt des letzten Laufs einer Session (G17, ollama-integration/08); fehlt ohne Lauf. */
  prompt?(sessionId: SessionId): string | undefined
}

/** Was der Adapter aus den Einstellungen liest, bei jedem Aufruf neu (`ollamaPort`, `ollamaContexts`, ollama-integration/09). */
export interface OllamaSettings {
  port(): number
  contextLength(model: string): number
}
