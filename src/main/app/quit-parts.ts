/**
 * Das Beenden im Zusammenbau: die Rückfrage aus dem Stand der App (Sessions, Shells, native Läufe, laufende Arbeit
 * der Erweiterungen) und ein Ablauf mit genau einem `app.quit()` (reliability/08). Die Schritte nach der Rückfrage
 * kommen aus der einen Liste (`lifecycle.ts`).
 */
import { runningShells, type Quit } from '../quit'
import type { SandboxesAtQuit } from '../sandbox'
import type { nativeHistoryGuard } from './native-lifecycle'
import { nothingToAsk, quitFlow, quitTimeouts, type QuitStep } from './quit-flow'

type Ask = Parameters<Quit['mayQuit']>[0]
type Quiet = Parameters<typeof nothingToAsk>[0]
type Counted =
  | 'openSessions'
  | 'runningShells'
  | 'runningNative'
  | 'runningWork'
  | 'dialog'
  | 'windows'
  | 'log'
  | 'sandboxes'
  | 'decided'

interface AppQuitParts {
  quit: Quit
  /** Die Rückfrage wartet, bis der Verlauf der nativen Sessions gesichert ist. */
  historyGuard: Pick<ReturnType<typeof nativeHistoryGuard>, 'ask'>
  /** Das Stoppen der Sessions aus ihren Aktionen. */
  stop: Omit<Ask, Counted>
  sessions: { openWindowSessions: Ask['openSessions'] }
  terminals: Parameters<typeof runningShells>[0] & Quiet['terminals']
  nativeSessions: Quiet['nativeSessions']
  contributions: Quiet['contributions'] & { runningWork: NonNullable<Ask['runningWork']> }
  /** Sandbox-Projekte in der Rückfrage (sandbox-projekt/09); gelöscht wird in ihrem Schritt. */
  sandboxes: Pick<
    SandboxesAtQuit,
    'mayAsk' | 'look' | 'choosePlaces' | 'moveKept' | 'confirm' | 'withdraw' | 'sessionEnds'
  >
  dialog: Ask['dialog']
  registry: Ask['windows'] & Quiet['registry']
  log: Ask['log'] & Parameters<typeof quitFlow>[1]['log']
  /** Die Schritte nach der Rückfrage, erst beim Beenden gelesen (`Lifecycle.quitSteps`). */
  steps(): readonly QuitStep[]
}

/** Der Ablauf des Beendens: Rückfrage, Schritte aus der Liste, genau ein `app.quit()`. */
export function appQuitFlow(app: Parameters<typeof quitFlow>[0], parts: AppQuitParts) {
  const { quit, terminals, nativeSessions, contributions, sandboxes, dialog, registry, log } = parts
  return quitFlow(app, {
    async ask(decided) {
      const allowed = await parts.historyGuard.ask(
        quit.mayQuit({
          ...parts.stop,
          openSessions: parts.sessions.openWindowSessions,
          runningShells: () => runningShells(terminals),
          runningNative: nativeSessions.runningCount,
          runningWork: contributions.runningWork,
          sandboxes,
          decided,
          dialog,
          windows: registry,
          log
        })
      )
      // Erst jetzt gilt „Löschen“: Auch der Verlauf konnte das Beenden noch abbrechen.
      if (allowed) sandboxes.confirm()
      return allowed
    },
    cancelled: sandboxes.withdraw,
    sessionEnds: sandboxes.sessionEnds,
    quiet: nothingToAsk({ registry, terminals, contributions, nativeSessions, sandboxes }),
    steps: parts.steps,
    log,
    ...quitTimeouts
  })
}
