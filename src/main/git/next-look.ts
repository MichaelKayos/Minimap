/**
 * Der nächste Blick eines Beobachters, der nichts Neues fand (worktree-management/30):
 * Ein offener Diff einer offenen Änderung zeigt den Inhalt der Datei, die Beobachter
 * kennen nur ihren Pfad. Wer so einen Diff liest, wünscht sich den nächsten Blick;
 * ohne Wunsch geht nichts an die Seite. Jeder Wunsch gilt einmal, das Neulesen
 * danach ist der nächste. So hängt der Diff am Takt des Beobachters, ohne eigenen.
 */
import { git } from '../../shared/contract/git'
import type { LookSource } from '../../shared/git/worktree-diff'
import { publish } from '../page/publish'
import type { Connection } from '../ports/connection'

export function createNextLook(source: LookSource) {
  let wanted = false
  return {
    want(): void {
      wanted = true
    },
    /** Der Beobachter sah nach, und nichts war anders. */
    unchanged(page: Connection): void {
      if (!wanted) return
      wanted = false
      publish(page, git.looked, source)
    }
  }
}
