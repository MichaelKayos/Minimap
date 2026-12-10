/** Vertrag für den Bereich Git. */
import * as v from 'valibot'
import { event, message, none } from './define'

export const git = {
  /**
   * Ab jetzt meldet `branch` den Git-Branch der Umgebung dieses Fensters, sofort
   * und danach bei jeder Änderung. Dort vorher anmelden.
   */
  watchBranch: message('git.watch-branch', { in: none, reads: true }),
  /** Der Branch, oder nichts, wenn die Umgebung zu keinem Repo gehört. */
  branch: event('git.branch', v.nullable(v.string()))
}
