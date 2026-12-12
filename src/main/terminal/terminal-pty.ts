/** Was Terminal und Start-Terminal gleich an den PTY-Port geben. */

/** Die Umgebung für die PTY: Was nicht gesetzt ist, fehlt. */
export function ptyEnvironment(env: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined))
}

/** Zeitgeber nach Namen: Ein neuer ersetzt den alten gleichen Namens, der Ablauf ruft `fire`. */
export function namedTimers<T extends string>(
  fire: (name: T) => void
): { set(name: T, ms: number): void; clear(name: T): void } {
  const running = new Map<T, ReturnType<typeof setTimeout>>()
  const clear = (name: T): void => {
    clearTimeout(running.get(name))
    running.delete(name)
  }
  return {
    set(name, ms) {
      clear(name)
      running.set(
        name,
        setTimeout(() => {
          running.delete(name)
          fire(name)
        }, ms)
      )
    },
    clear
  }
}
