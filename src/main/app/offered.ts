import type { Disposable } from '../ports/disposable'
import type { ExtensionToolCalls, LocalToolSources, StudioToolCalls } from '../ports/local-tools'

/**
 * Ein Platz, den eine Erweiterung füllt, solange sie läuft (erweiterungen/36: das Studio-Werkzeug im Prozess für
 * Ollama). `offer` gibt die Abmeldung zurück; ein späteres Angebot ersetzt ein früheres, dessen Abmeldung dann
 * nichts mehr leert.
 */
function offered<T>() {
  let current: T | undefined
  return {
    current: () => current,
    offer(value: T): Disposable {
      current = value
      return {
        dispose: () => {
          if (current === value) current = undefined
        }
      }
    }
  }
}

/**
 * Minimaps eigene Werkzeuge für Ollama (ollama-integration/10): die der Erweiterungen aus dem Erweiterungs-Host, das
 * des Studios, solange die Kern-Erweiterung `design-studio` läuft und es anbietet (erweiterungen/36).
 */
export function localToolsOf(extensions: () => ExtensionToolCalls | undefined) {
  const studio = offered<StudioToolCalls>()
  return {
    localTools: (): LocalToolSources => ({ extensions: extensions(), studio: studio.current() }),
    offers: { offerStudio: studio.offer }
  }
}
