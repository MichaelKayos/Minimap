/**
 * Gemeinsamer Zustandsautomat für die Hintergrund-Startprüfungen (`claude-status` und `provider-status`).
 * Verhindert parallele Prüfläufe und meldet jeden neuen Stand an alle Zuhörer.
 */
interface StatusKeeper<T> {
  status(): T
  start(): void
  recheck(): Promise<T>
}

export function createStatusKeeper<T>(options: {
  checking: () => T
  run: () => Promise<T>
  changed: (status: T) => void
  skipRecheck?: (current: T | undefined) => boolean
}): StatusKeeper<T> {
  let current: T | undefined
  let running: Promise<T> | undefined

  function set(next: T): void {
    current = next
    options.changed(next)
  }

  function startRun(): Promise<T> {
    set(options.checking())
    const started = options.run().then((status) => {
      running = undefined
      set(status)
      return status
    })
    running = started
    return started
  }

  return {
    status() {
      if (!current) void startRun()
      return current!
    },
    start() {
      if (!current) void startRun()
    },
    recheck() {
      if (running) return running
      if (options.skipRecheck?.(current)) return Promise.resolve(current!)
      return startRun()
    }
  }
}
