/**
 * Das Beenden der App als ein Ablauf (reliability/08): zuerst die Rückfrage, die
 * abbrechen kann (`quit.ts`), dann die Schritte der Reihe nach, dann genau ein
 * Beenden. `before-quit` und `will-quit` von Electron geben nur hierher ab, und
 * der Zustand liegt nur hier. Hier steht das einzige `app.quit()` im
 * Hauptprozess; wer die App beenden will, ruft `request`.
 *
 * Welche Schritte es gibt, weiß der Ablauf nicht: Sie entstehen beim Beenden
 * aus der Liste der Ressourcen (`lifecycle.ts`, architecture/89).
 *
 * Ein Schritt gibt ein Versprechen zurück, wenn das Beenden auf ihn warten
 * muss, sonst nichts. Bleiben alle ohne Versprechen, hält `will-quit` nichts an
 * (so endet die App unter macOS und Linux ohne Aufzeichnung sofort). Wirft ein
 * Schritt oder reißt er die Zeitgrenze, steht das im Protokoll, und der nächste
 * kommt dran.
 *
 * Drei Ränder (app-rahmen/37): Ist nichts offen (`quiet`), hält `before-quit`
 * nichts an; unter macOS bräche ein angehaltenes `before-quit` sonst das
 * Abmelden ab. Bleibt `will-quit` nach dem Beschluss aus, weil Electron das
 * Beenden abbrach, fällt der Ablauf nach `allowedLimitMs` zurück auf `idle`.
 * Unter Windows meldet Electron beim Abmelden und Herunterfahren weder
 * `before-quit` noch `will-quit`, sondern `query-session-end` (anhaltbar) und
 * `session-end` (nicht mehr anhaltbar): Das erste führt in die Rückfrage, das
 * zweite sofort in die Schritte.
 */
import type { Logger } from '../ports/logger'

export interface QuitStep {
  /** Steht im Protokoll, wenn der Schritt scheitert, etwa `diagnostics.stop`. */
  name: string
  run(): Promise<void> | void
}

/** Was der Ablauf von Electrons `app` braucht; die Ereignisse beim Ende der Sitzung nur unter Windows. */
interface QuitApp {
  on(
    event: 'before-quit' | 'will-quit' | 'query-session-end' | 'session-end',
    listener: (event: { preventDefault(): void }) => void
  ): unknown
  quit(): void
}

/** Was `nothingToAsk` über den Stand der App fragt. */
interface QuietParts {
  registry: { environmentPages(): readonly unknown[] }
  terminals: { anyStopping(): boolean }
  contributions: { running(): number }
  nativeSessions: { outstanding(): boolean; runningCount(): number }
  sandboxes?: { mayAsk(): boolean }
}

/** Ohne Umgebung, Stoppen und Sandbox-Projekte gibt es nichts zu fragen; dann hält nichts das Beenden an (`quiet`). */
export const nothingToAsk =
  ({ registry, terminals, contributions, nativeSessions, sandboxes }: QuietParts) =>
  (): boolean =>
    registry.environmentPages().length === 0 &&
    !terminals.anyStopping() &&
    !contributions.running() &&
    !nativeSessions.outstanding() &&
    !nativeSessions.runningCount() &&
    !sandboxes?.mayAsk()

export const quitTimeouts = {
  /** Höchstdauer eines einzelnen Schritts beim Beenden. */
  stepLimitMs: 10_000,
  /** Wartezeit auf `will-quit`, bevor das Beenden als abgebrochen gilt (app-rahmen/37). */
  allowedLimitMs: 10_000
} as const

interface QuitFlowOptions {
  /**
   * Schritt 1, die Rückfrage: `true`, wenn die App enden darf; `false` bricht ab. Ab `decided` hat der Nutzer
   * geantwortet: Ein weiteres Beenden, solange noch etwas läuft (eine Sandbox zieht um), fragt nicht noch einmal.
   */
  ask(decided: () => void): Promise<boolean>
  /** Das Beenden ist abgebrochen, vom Nutzer oder von Electron: Was er dafür zustimmte, gilt nicht mehr. */
  cancelled?(): void
  /** Die Sitzung von Windows endet; gleich danach laufen die Schritte. */
  sessionEnds?(): void
  /** Nichts zu fragen: keine Umgebung offen, kein Stoppen im Gang. Dann hält nichts das Beenden an. */
  quiet(): boolean
  /** Die Schritte nach der Rückfrage, erst bei `will-quit` gefragt (`Lifecycle.quitSteps`). */
  steps(): readonly QuitStep[]
  log: Pick<Logger, 'error' | 'info'>
  /** So lange darf ein Schritt höchstens dauern. */
  stepLimitMs: number
  /** So lange wartet „beschlossen“ höchstens auf `will-quit`, dann gilt das Beenden als abgebrochen. */
  allowedLimitMs: number
}

interface QuitFlow {
  /**
   * Verlangt das Beenden, etwa nach dem letzten Fenster. Die Rückfrage kommt trotzdem. Endet sie ohne Beenden
   * („Abbrechen“, oder Electron bricht nach dem Beschluss ab), ruft der Ablauf `cancelled` einmal (erweiterungen/12:
   * ein vorgemerkter Neustart gilt dann nicht mehr).
   */
  readonly request: (cancelled?: () => void) => void
  /** Die Rückfrage ist durch: Ein Fenster, das jetzt zugeht, fragt nicht mehr selbst. */
  readonly isQuitting: () => boolean
}

/**
 * `idle`: nichts verlangt oder abgebrochen. `asking`: die Rückfrage ist offen.
 * `allowed`: beschlossen, die Fenster gehen zu; höchstens `allowedLimitMs` lang. `running`: die Schritte laufen.
 * `done`: das nächste `will-quit` beendet die App.
 */
type Phase = 'idle' | 'asking' | 'allowed' | 'running' | 'done'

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

export function quitFlow(app: QuitApp, options: QuitFlowOptions): QuitFlow {
  const { ask, quiet, steps, log } = options
  let phase: Phase = 'idle'
  /** Ein Beenden kam, während die Rückfrage offen war: Endet sie ohne Beenden, kommt sie noch einmal. */
  let again = false
  /** Die offene Rückfrage ist beantwortet, das Beenden aber noch nicht beschlossen. */
  let decided = false
  /** Läuft, solange der Beschluss auf `will-quit` wartet. */
  let deadline: ReturnType<typeof setTimeout> | undefined
  /** Wer das Beenden verlangte und vom Abbruch erfahren will. */
  let requesters: (() => void)[] = []

  /** Das Beenden ist abgebrochen: Wer es verlangte, erfährt es einmal. */
  function cancel(): void {
    options.cancelled?.()
    for (const cancelled of requesters.splice(0)) cancelled()
  }

  /** Das einzige `app.quit()` im Hauptprozess (Lint-Test in `tests/lint/grenzen.test.ts`). */
  const quit = (): void => app.quit()

  /** Beschlossen: Die Fenster gehen zu. Kommt `will-quit` nicht, gilt das Beenden als abgebrochen. */
  function allow(): void {
    phase = 'allowed'
    clearTimeout(deadline)
    deadline = setTimeout(() => {
      if (phase !== 'allowed') return
      phase = 'idle'
      cancel()
    }, options.allowedLimitMs)
  }

  function question(): void {
    phase = 'asking'
    again = false
    decided = false
    void ask(() => (decided = true))
      .catch((error: unknown) => {
        log.error('App beenden', error)
        return false
      })
      .then((allowed) => {
        // Inzwischen endete die Sitzung von Windows; die Schritte laufen schon.
        if (phase !== 'asking') return
        if (allowed) {
          allow()
          // Electron meldet `before-quit` noch einmal; diesmal geht es durch.
          quit()
          return
        }
        phase = 'idle'
        if (again) question()
        else cancel()
      })
  }

  /** Die Schritte; `true`, solange auf einen gewartet wird. Danach beendet der Ablauf die App selbst. */
  function finish(): boolean {
    clearTimeout(deadline)
    requesters = []
    const list = steps()
    // Eine Zeile zum Beenden (architecture/120), bevor die Schritte das Protokoll womöglich schließen.
    log.info('app.quit', { steps: list.length })
    const waiting = stepRunner(list, options)()
    if (!waiting) {
      phase = 'done'
      return false
    }
    phase = 'running'
    // Erst nach `will-quit`: Sind alle Schritte schon in derselben Runde fertig (etwa der MCP-Endpunkt ohne
    // offene Verbindung), überhörte Electron ein `app.quit()` noch während `will-quit`, danach gälte das
    // angehaltene `will-quit`, und die App liefe ohne Fenster weiter.
    void waiting.then(() => {
      phase = 'done'
      // In einer neuen Aufgabe, nicht in der Kette des letzten Schritts: Unter Windows überging Electron ein
      // app.quit() aus der Kette, die das Schließen des HTTP-Servers des MCP-Endpunkts erfüllt; ohne Fenster blieb
      // der Prozess stehen und hielt die Sperre aufs Profil (testarchitektur/82).
      setTimeout(quit, 0)
    })
    return true
  }

  app.on('before-quit', (event) => {
    if (phase !== 'idle' && phase !== 'asking') return
    // Nichts offen: durchlassen, ohne Rückfrage.
    if (phase === 'idle' && quiet()) return allow()
    // Electron wartet nicht. Der Ablauf beendet die App danach selbst noch einmal.
    event.preventDefault()
    if (phase === 'asking') again ||= !decided
    else question()
  })

  app.on('will-quit', (event) => {
    if (phase === 'done') return
    // Ein weiteres Beenden, während die Schritte laufen: weiter anhalten, nichts doppelt.
    if (phase === 'running') return event.preventDefault()
    if (finish()) event.preventDefault()
  })

  // Windows will die Sitzung beenden; jedes Fenster meldet es. Ist etwas offen,
  // hält das die Sitzung an, bis die Rückfrage entschieden ist und die Schritte durch sind.
  app.on('query-session-end', (event) => {
    if (phase === 'done' || (phase === 'idle' && quiet())) return
    event.preventDefault()
    if (phase === 'idle') question()
  })

  // Die Sitzung endet, ob die App will oder nicht: ohne Rückfrage sofort die Schritte.
  app.on('session-end', () => {
    if (phase === 'running' || phase === 'done') return
    options.sessionEnds?.()
    if (!finish()) quit()
  })

  return {
    request(cancelled) {
      if (cancelled) requesters.push(cancelled)
      quit()
    },
    isQuitting: () => phase !== 'idle' && phase !== 'asking'
  }
}
