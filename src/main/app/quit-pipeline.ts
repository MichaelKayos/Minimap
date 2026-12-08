/**
 * Das Ende der App nach der Rückfrage (`before-quit`, `quit.ts`): ein einziger
 * `will-quit`-Handler, der die Schritte der Reihe nach ausführt und die App
 * danach genau einmal beendet.
 *
 * Ein Schritt gibt ein Versprechen zurück, wenn das Beenden auf ihn warten
 * muss, sonst nichts. Bleiben alle ohne Versprechen, hält der Handler nichts an
 * (so endet die App unter macOS und Linux ohne Aufzeichnung wie bisher sofort).
 * Wirft ein Schritt oder reißt er die Zeitgrenze, steht das im Protokoll, und
 * der nächste kommt dran.
 */
import type { Logger } from '../ports/logger'

export interface QuitStep {
  /** Steht im Protokoll, wenn der Schritt scheitert, etwa `diagnostics.stop`. */
  name: string
  run(): Promise<void> | void
}

/** Was die Pipeline von Electrons `app` braucht. */
interface QuitApp {
  on(event: 'will-quit', listener: (event: { preventDefault(): void }) => void): unknown
  quit(): void
}

interface QuitPipelineOptions {
  log: Pick<Logger, 'error'>
  /** So lange darf ein Schritt höchstens dauern. */
  stepLimitMs: number
}

export function quitPipeline(app: QuitApp, steps: readonly QuitStep[], { log, stepLimitMs }: QuitPipelineOptions): void {
  let state: 'idle' | 'running' | 'done' = 'idle'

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
  function runAll(): Promise<void> | undefined {
    for (const [index, step] of steps.entries()) {
      const waiting = attempt(step)
      if (waiting) return waiting.then(() => rest(index + 1))
    }
    return undefined
  }

  app.on('will-quit', (event) => {
    if (state === 'done') return
    // Ein weiteres Beenden, während die Schritte laufen: weiter anhalten, nichts doppelt.
    if (state === 'running') return event.preventDefault()
    const waiting = runAll()
    if (!waiting) {
      state = 'done'
      return
    }
    state = 'running'
    event.preventDefault()
    void waiting.then(() => {
      state = 'done'
      app.quit()
    })
  })
}
