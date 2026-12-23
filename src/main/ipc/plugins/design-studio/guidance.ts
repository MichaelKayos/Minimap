/**
 * Der Hash der Leitlinien einer Fassung der Ideen (D38) für „Prototyp aus einer Fassung“: Die Fassungen gehören den
 * Assistenten des Studios (erweiterungen/31), die das Studio nutzen. Sie bieten ihren Leser hier an, solange sie
 * laufen (`offer`); ohne sie hat eine Fassung keinen Hash, und die Verknüpfung steht ohne (D28). So kennt das Studio
 * die Assistenten nicht, und die Probe „Entfernen“ für `studio-assistants` lässt es übersetzbar.
 */
import type { GuidanceOf } from '../../../studio'
import type { Disposable } from '../../../ports/disposable'

interface IdeaGuidance {
  /** Bietet den Leser der Fassungen an; die Rückgabe nimmt ihn zurück. */
  offer(of: GuidanceOf): Disposable
  /** Der Hash aus dem angebotenen Leser, ohne ihn `null`. */
  of: GuidanceOf
}

export function createIdeaGuidance(): IdeaGuidance {
  let offered: GuidanceOf | undefined
  return {
    offer(of) {
      offered = of
      return {
        dispose: () => {
          if (offered === of) offered = undefined
        }
      }
    },
    of: (files, root, path, designSystem) =>
      offered ? offered(files, root, path, designSystem) : Promise.resolve(null)
  }
}
