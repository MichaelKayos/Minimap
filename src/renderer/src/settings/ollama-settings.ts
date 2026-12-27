/**
 * Die reinen Teile des Eintrags „Ollama“ unter Anbieter (ollama-integration/09): die neuen Werte
 * der Einstellung `ollamaContexts` bilden und die Wahl der Modelle.
 */
import { OLLAMA_DEFAULT_CONTEXT, type OllamaModel } from '../../../shared/sessions/ollama'

/** Der Kontext eines Modells gesetzt; die Vorgabe fällt aus der Einstellung, damit sie einer neuen Vorgabe folgt. */
export function withContext(contexts: Readonly<Record<string, number>>, model: string, value: number) {
  const next = Object.fromEntries(Object.entries(contexts).filter(([name]) => name !== model))
  return value === OLLAMA_DEFAULT_CONTEXT ? next : { ...next, [model]: value }
}

/** Ein Eintrag der Auswahl; `tools: null`: gewählt, aber gerade nicht installiert oder nicht gemeldet. */
interface ModelChoice {
  name: string
  tools: boolean | null
}

/** Die installierten Modelle, dazu gewählte, die fehlen: Die Auswahl zeigt immer, was gespeichert ist. */
export function modelChoices(models: readonly OllamaModel[], chosen: readonly (string | null)[]): ModelChoice[] {
  const listed: ModelChoice[] = models.map((model) => ({ name: model.name, tools: model.tools }))
  for (const name of chosen)
    if (name !== null && !listed.some((item) => item.name === name)) listed.push({ name, tools: null })
  return listed
}
