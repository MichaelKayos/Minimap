/** Vertrag für den Bereich Git. */
import { event, message, none, type } from './define'

export const git = {
  /**
   * Ab jetzt meldet `branch` den Git-Branch der Umgebung dieses Fensters, sofort
   * und danach bei jeder Änderung. Dort vorher anmelden.
   */
  watchBranch: message('git.watch-branch', { in: none }),
  /** Der Branch, oder nichts, wenn die Umgebung zu keinem Repo gehört. */
  branch: event('git.branch', type<string | undefined>())
}
