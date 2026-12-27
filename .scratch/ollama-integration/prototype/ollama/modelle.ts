// Modelle und Zustände wie auf dem Rechner der Recherche (research/ollama-api.md): Fähigkeiten aus `/api/show`.
export type Ability = 'tools' | 'thinking'
export interface OllamaModel {
  name: string
  size: string
  abilities: Ability[]
  context: number
}
export type OllamaState = 'missing' | 'stopped' | 'empty' | 'no-tools' | 'ready'

const installed: OllamaModel[] = [
  { name: 'qwen3:1.7b', size: '1,4 GB', abilities: ['tools', 'thinking'], context: 8192 },
  { name: 'llama3.2:1b', size: '1,3 GB', abilities: ['tools'], context: 8192 },
  { name: 'gemma3:1b', size: '806 MB', abilities: [], context: 8192 }
]

/** Viele Modelle für die Lastdaten, darunter sehr lange Namen. */
const many: OllamaModel[] = [
  ...installed,
  ...['qwen2.5-coder:7b', 'qwen2.5-coder:14b', 'deepseek-r1:8b', 'mistral-small3.2:24b', 'phi4-mini:3.8b'].map(
    (name) => ({ name, size: '4,7 GB', abilities: ['tools'] as Ability[], context: 8192 })
  ),
  {
    name: 'hf.co/unsloth/Qwen3-Coder-30B-A3B-Instruct-GGUF:Q4_K_M',
    size: '18 GB',
    abilities: ['tools'],
    context: 8192
  },
  { name: 'nomic-embed-text:latest', size: '274 MB', abilities: [], context: 2048 }
]

export function modelsFor(state: OllamaState, load: boolean): OllamaModel[] {
  if (state === 'missing' || state === 'stopped' || state === 'empty') return []
  if (state === 'no-tools') return installed.filter((model) => !model.abilities.includes('tools'))
  return load ? many : installed
}

/** Das Modell für `ollama pull`, wenn keines mit Werkzeugen da ist (G19). */
export const suggestedModel = 'qwen3:1.7b'
