// Neue Texte des Clickdummys ollama-integration/03. Beim Bau ziehen sie in den Katalog (`src/shared/i18n/de|en/`):
// `start` zu `sessionDialogs.newSession.ollama`, `allow` und `allowed` zu `nativeDecision`, `facts` zu `nativeOptions`.
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { computed } from 'vue'

const de = {
  start: {
    model: 'Modell',
    think: 'Denken',
    states: {
      missing: 'Nicht installiert',
      stopped: 'Läuft nicht',
      empty: 'Keine Modelle',
      'no-tools': 'Kein Modell mit Werkzeugen',
      ready: 'Bereit'
    },
    abilities: { tools: 'Werkzeuge', thinking: 'Denken', chatOnly: 'Nur Chat' },
    context: (tokens: string) => 'Kontext ' + tokens,
    copy: 'Kopieren',
    copied: 'Kopiert',
    recheck: 'Erneut prüfen',
    install: 'ollama.com/download'
  },
  allow: 'Für diese Session erlauben',
  allowed: 'Bearbeiten erlaubt',
  facts: {
    local: 'lokal',
    tokens: (prompt: string, output: string) => prompt + ' ein · ' + output + ' aus'
  }
}

const en: typeof de = {
  start: {
    model: 'Model',
    think: 'Think',
    states: {
      missing: 'Not installed',
      stopped: 'Not running',
      empty: 'No models',
      'no-tools': 'No model with tools',
      ready: 'Ready'
    },
    abilities: { tools: 'Tools', thinking: 'Thinking', chatOnly: 'Chat only' },
    context: (tokens: string) => 'Context ' + tokens,
    copy: 'Copy',
    copied: 'Copied',
    recheck: 'Check again',
    install: 'ollama.com/download'
  },
  allow: 'Allow for this session',
  allowed: 'Edits allowed',
  facts: {
    local: 'local',
    tokens: (prompt: string, output: string) => prompt + ' in · ' + output + ' out'
  }
}

export type OllamaTexts = typeof de

export function useOllamaTexts() {
  const messages = useMessages()
  return computed(() => (messages.value.nativeDecision.deny === 'Ablehnen' ? de : en))
}
