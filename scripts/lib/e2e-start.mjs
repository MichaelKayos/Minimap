// Der Start der App im E2E (testarchitektur/96): Unter Last lief er einmal in 228 Fällen in seine Frist. Genau dann, und
// nur dann, versucht das Gerüst ihn ein einziges Mal neu, sobald der erste Prozess fort und das Testprofil frei ist.
// Jede Wiederholung steht im Ergebnis des Laufs (`interventions` in e2e-expected.mjs): Sie ist ein Befund.
// Hier steht der Ablauf; Prozesse, Zeit und Bericht gibt tests/e2e/support/harness.mjs hinein.

/** So oft fragt der Start im Abstand von `HOLDER_PAUSE_MS`, ob das Profil frei ist. */
const HOLDER_CHECKS = 20
const HOLDER_PAUSE_MS = 500

/**
 * Ob ein Start an seiner Frist scheiterte: Playwright wirft dafür `TimeoutError`, beim Starten des Prozesses wie beim
 * Warten auf das erste Fenster. Ein Prozess, der endet oder nicht startet, ist keine Zeitüberschreitung.
 * @param {unknown} error
 * @returns {error is Error}
 */
export const isStartTimeout = (error) => error instanceof Error && error.name === 'TimeoutError'

/**
 * Beendet eine App hart und wartet, bis kein Prozess mehr das Profil hält. Solange einer es hält, endete der nächste
 * Start sofort (Sperre gegen eine zweite Instanz, testarchitektur/82). Das Ende des gestarteten Prozesses genügt nicht:
 * Unter Windows startet Playwright die App über `cmd.exe`, und unter Last überlebt sie es um Sekunden.
 * @param {import('./e2e-start.mjs').EndSteps} steps
 * @returns {Promise<boolean>} ob das Profil frei ist
 */
export async function freeProfile({ end, holders, kill, pause }) {
  await end()
  const left = await holders()
  if (!left.length) return true
  await kill(left)
  for (let check = 0; check < HOLDER_CHECKS; check++) {
    if (!(await holders()).length) return true
    await pause(HOLDER_PAUSE_MS)
  }
  return false
}

/**
 * Startet die App und wiederholt den Start genau einmal, wenn er in die Frist lief. Läuft auch der zweite in die Frist,
 * gilt der ursprüngliche Fehler; scheitert er anders, sein eigener.
 * @template T
 * @param {import('./e2e-start.mjs').StartSteps<T>} steps
 * @returns {Promise<T>}
 */
export async function startWithRetry(steps) {
  try {
    return await steps.start()
  } catch (error) {
    if (!isStartTimeout(error)) throw error
    // Vor dem Beenden: Der Bericht nennt die Frist auch, wenn danach die Zeit des Falls abläuft.
    const reason = error.message.split('\n', 1)[0]
    steps.report(`App-Start lief in die Frist und wird einmal wiederholt: ${reason}`)
    if (!(await freeProfile(steps))) {
      steps.report('Kein zweiter App-Start: Der erste Prozess hält das Testprofil noch.')
      throw error
    }
    try {
      return await steps.start()
    } catch (second) {
      throw isStartTimeout(second) ? error : second
    }
  }
}

/**
 * Gibt dem laufenden Fall, Hook oder Aufbau des Workers für `run` vorab `extra` ms dazu und danach seine Frist `limit`
 * zurück: Ein Schritt mit eigenen Fristen (Start der App, Ende nach einem Absturz) endet so an ihnen und wird gemeldet,
 * auch spät im Fall. Behalten darf der Fall nur die Zeit eines Schritts, der `keep` ruft, weil das Gerüst eingriff; die
 * nicht gebrauchte Zeit verfällt immer, auch über mehrere Neustarts.
 * @template T
 * @param {{ limit: number, set: (ms: number) => void, now?: () => number }} clock
 * @param {number} extra
 * @param {(keep: () => void) => Promise<T>} run
 * @returns {Promise<T>}
 */
export async function withExtraTime({ limit, set, now = Date.now }, extra, run) {
  const began = now()
  let kept = false
  set(limit + extra)
  try {
    return await run(() => {
      kept = true
    })
  } finally {
    set(limit + (kept ? now() - began : 0))
  }
}

/**
 * Führt einen Start mit der Frist `timeout` aus und hält die Folgen derselben Zeitüberschreitung vom Fall fern: Läuft
 * `electron.launch` ab, bevor der Prozess seinen Debugger meldet, lehnt Playwright weitere, von ihm nicht behandelte
 * Promises mit derselben Meldung ab. Der Worker nähme sie als eigenen Fehler, der Fall wäre rot und der zweite
 * Versuch vergebens. Der Start selbst scheitert weiter mit seinem Fehler; jede andere Ablehnung geht an den Worker.
 * @template T
 * @param {(timeout: number) => Promise<T>} launch
 * @param {number} timeout
 * @param {import('node:events').EventEmitter} [target]
 * @returns {Promise<T>}
 */
export async function launchWithin(launch, timeout, target = process) {
  const listeners = target.listeners('unhandledRejection')
  /** @param {unknown} reason @param {unknown} promise */
  const guard = (reason, promise) => {
    if (isStartTimeout(reason) && reason.message.includes(`Timeout ${timeout}ms exceeded`)) return
    for (const listener of listeners) Reflect.apply(listener, target, [reason, promise])
    // Ohne anderen Zuhörer endete der Prozess daran; das soll dieser hier nicht verdecken.
    if (!listeners.length) throw reason
  }
  target.removeAllListeners('unhandledRejection')
  target.on('unhandledRejection', guard)
  try {
    return await launch(timeout)
  } finally {
    // Node meldet unbehandelte Ablehnungen erst nach den Microtasks.
    await new Promise((done) => setImmediate(done))
    target.off('unhandledRejection', guard)
    for (const listener of listeners)
      target.on('unhandledRejection', /** @type {(...args: any[]) => void} */ (listener))
  }
}
