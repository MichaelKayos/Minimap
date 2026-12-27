/**
 * Ollama im Dialog „Neue Session“ (ollama-integration/08): der Zustand als Wort (G19) und der Befehl, der ihn behebt.
 * Rein, ohne Vue: aus der Antwort von `api.ollama.status()`.
 */
import type { OllamaModel, OllamaStatus } from '../../../shared/sessions/ollama'

/**
 * `missing`: nicht installiert; `stopped`: läuft nicht; `empty`: keine Modelle; `unreadable`: die Liste scheiterte;
 * `no-tools`: keines mit Werkzeugen.
 */
export type OllamaStartState = 'missing' | 'stopped' | 'empty' | 'unreadable' | 'no-tools' | 'ready'

/** Das Modell für `ollama pull`, wenn keines mit Werkzeugen da ist (G19). */
const OLLAMA_SUGGESTED_MODEL = 'qwen3:1.7b'

export function ollamaStartState(status: OllamaStatus): OllamaStartState {
  const { availability, models } = status
  if (availability.state === 'not-installed') return 'missing'
  if (availability.state === 'not-running') return 'stopped'
  if (status.modelsReason === 'unreadable') return 'unreadable'
  if (!models.length) return 'empty'
  return models.some((model) => model.tools) ? 'ready' : 'no-tools'
}

/** Der Befehl zum Kopieren; ohne Installation gibt es keinen, dafür den Link zum Download. */
export function ollamaCommand(state: OllamaStartState): string | undefined {
  if (state === 'stopped') return 'ollama serve'
  if (state === 'empty' || state === 'no-tools') return 'ollama pull ' + OLLAMA_SUGGESTED_MODEL
  return undefined
}

/** Ob mit dem Zustand eine Session starten kann: Ein Modell ohne Werkzeuge startet als „Nur Chat“ (G6). */
export const ollamaStartable = (state: OllamaStartState) => state === 'ready' || state === 'no-tools'

/**
 * Das Modell vorwählen: die bisherige Wahl, sonst die Vorgabe für den Ordner (G23), sonst das erste auf diesem Rechner.
 * Eines aus der Cloud wählt nur der Nutzer selbst.
 */
export function ollamaPick(models: readonly OllamaModel[], current: string, preferred: string | null): string {
  const known = (name: string | null) => name !== null && models.some((model) => model.name === name)
  if (known(current)) return current
  if (known(preferred)) return preferred ?? ''
  return models.find((model) => !model.cloud)?.name ?? ''
}
