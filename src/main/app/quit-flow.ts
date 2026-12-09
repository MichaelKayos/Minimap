/**
 * Das Beenden der App als ein Ablauf (technik/120): zuerst die Rückfrage, die
 * abbrechen kann (`quit.ts`), dann die Schritte der Reihe nach, dann genau ein
 * Beenden. `before-quit` und `will-quit` von Electron geben nur hierher ab, und
 * der Zustand liegt nur hier. Hier steht das einzige `app.quit()` im
 * Hauptprozess; wer die App beenden will, ruft `request`.
 *
 * Ein Schritt gibt ein Versprechen zurück, wenn das Beenden auf ihn warten
 * muss, sonst nichts. Bleiben alle ohne Versprechen, hält `will-quit` nichts an
 * (so endet die App unter macOS und Linux ohne Aufzeichnung sofort). Wirft ein
 * Schritt oder reißt er die Zeitgrenze, steht das im Protokoll, und der nächste
 * kommt dran.
 */
import type { Logger } from '../ports/logger'
import type { PtyPort } from '../ports/pty'
import type { TerminalDrain } from './quit-drain'

export interface QuitStep {
  /** Steht im Protokoll, wenn der Schritt scheitert, etwa `diagnostics.stop`. */
  name: string
  run(): Promise<void> | void
}

/** Was der Ablauf von Electrons `app` braucht. */
interface QuitApp {
  on(event: 'before-quit' | 'will-quit', listener: (event: { preventDefault(): void }) => void): unknown
  quit(): void
}

interface QuitFlowOptions {
  /** Schritt 1, die Rückfrage: `true`, wenn die App enden darf; `false` bricht ab. */
  ask(): Promise<boolean>
  /** Die Schritte nach der Rückfrage, siehe `appQuitSteps`. */
  steps: readonly QuitStep[]
  log: Pick<Logger, 'error'>
  /** So lange darf ein Schritt höchstens dauern. */
  stepLimitMs: number
}

interface QuitFlow {
  /** Verlangt das Beenden, etwa nach dem letzten Fenster. Die Rückfrage kommt trotzdem. */
  readonly request: () => void
  /** Die Rückfrage ist durch: Ein Fenster, das jetzt zugeht, fragt nicht mehr selbst. */
  readonly isQuitting: () => boolean
}

/**
 * `idle`: nichts verlangt oder abgebrochen. `asking`: die Rückfrage ist offen.
 * `allowed`: beschlossen, die Fenster gehen zu. `running`: die Schritte laufen.
 * `done`: das nächste `will-quit` beendet die App.
 */
type Phase = 'idle' | 'asking' | 'allowed' | 'running' | 'done'

/** Was die Schritte der App brauchen; `compose.ts` gibt die echten, Tests falsche. */
interface AppQuitParts {
  terminals: TerminalDrain
  /** Speichert eine laufende Aufzeichnung (`finishDiagnostics`). */
  finishRecording(): Promise<void> | void
  pty: Pick<PtyPort, 'shutdown'>
}

/**
 * Die Schritte der App nach der Rückfrage. Die Terminals trennt der erste
 * Schritt, ihre Wartezeit läuft ab da, auch während die Aufzeichnung
 * gespeichert wird. Der PTY-Port schließt erst nach den Terminals.
 */
export function appQuitSteps({ terminals, finishRecording, pty }: AppQuitParts): QuitStep[] {
  return [
    { name: 'terminals.detach', run: () => terminals.detach() },
    { name: 'diagnostics.stop', run: finishRecording },
    { name: 'terminals.settle', run: () => terminals.settled() },
    { name: 'pty.shutdown', run: () => pty.shutdown() }
  ]
}

/** Führt die Schritte aus, jeden höchstens `stepLimitMs` lang. */
function stepRunner(steps: readonly QuitStep[], { log, stepLimitMs }: Pick<QuitFlowOptions, 'log' | 'stepLimitMs'>) {
  /** Wartet auf den Schritt, höchstens `stepLimitMs`. Wird nie abgelehnt. */
  function bounded(step: QuitStep, running: Promise<void>): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const limit = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        log.error(step.name, `Beenden: nach ${stepLimitMs} ms nicht fertig, es geht ohne weiter`)
        resolve()
      }, stepLimitMs)
    })
    const done = running.catch((error: unknown) => log.error(step.name, error))
    return Promise.race([done, limit]).finally(() => clearTimeout(timer))
  }

  /** Führt den Schritt aus. Ein Versprechen nur, wenn er warten lässt. */
  function attempt(step: QuitStep): Promise<void> | undefined {
    try {
      const running = step.run()
      return running ? bounded(step, running) : undefined
    } catch (error) {
      log.error(step.name, error)
      return undefined
    }
  }

  async function rest(from: number): Promise<void> {
    for (const step of steps.slice(from)) await attempt(step)
  }

  /** Bis zum ersten Schritt, der warten lässt, ohne Anhalten; ab dort der Reihe nach. */
  return function runAll(): Promise<void> | undefined {
    for (const [index, step] of steps.entries()) {
      const waiting = attempt(step)
      if (waiting) return waiting.then(() => rest(index + 1))
    }
    return undefined
  }
}

export function quitFlow(app: QuitApp, { ask, steps, log, stepLimitMs }: QuitFlowOptions): QuitFlow {
  let phase: Phase = 'idle'
  /** Ein Beenden kam, während die Rückfrage offen war: Endet sie ohne Beenden, kommt sie noch einmal. */
  let again = false
  const runAll = stepRunner(steps, { log, stepLimitMs })

  /** Das einzige `app.quit()` im Hauptprozess (Lint-Test in `tests/lint/grenzen.test.ts`). */
  const quit = (): void => app.quit()

  function question(): void {
    phase = 'asking'
    again = false
    void ask()
      .catch((error: unknown) => {
        log.error('App beenden', error)
        return false
      })
      .then((allowed) => {
        if (allowed) {
          phase = 'allowed'
          // Electron meldet `before-quit` noch einmal; diesmal geht es durch.
          quit()
          return
        }
        phase = 'idle'
        if (again) question()
      })
  }

  app.on('before-quit', (event) => {
    if (phase !== 'idle' && phase !== 'asking') return
    // Electron wartet nicht. Der Ablauf beendet die App danach selbst noch einmal.
    event.preventDefault()
    if (phase === 'asking') again = true
    else question()
  })

  app.on('will-quit', (event) => {
    if (phase === 'done') return
    // Ein weiteres Beenden, während die Schritte laufen: weiter anhalten, nichts doppelt.
    if (phase === 'running') return event.preventDefault()
    const waiting = runAll()
    if (!waiting) {
      phase = 'done'
      return
    }
    phase = 'running'
    event.preventDefault()
    void waiting.then(() => {
      phase = 'done'
      quit()
    })
  })

  return {
    request: quit,
    isQuitting: () => phase !== 'idle' && phase !== 'asking'
  }
}
