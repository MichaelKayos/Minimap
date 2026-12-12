/**
 * „Anfangswert holen, dann den Ereignissen folgen“ an einer Stelle. `followValue`
 * meldet sich zuerst an und fragt dann; so geht keine Änderung zwischen Frage und
 * Anmeldung verloren. Kam bis zur Antwort schon ein Ereignis, ist es neuer als die
 * Antwort, und die Antwort wird verworfen. Trägt der Stand einen Zähler
 * (`revision`), nimmt `followValue` nur Stände an, die neuer sind als der zuletzt
 * angenommene.
 */

interface FollowOptions<T> {
  /** Der Zähler eines Stands, der als Ganzes kommt; ein größerer Wert ist neuer. */
  readonly revision?: (value: T) => number
  /** Scheitert die Anfrage oder das Übernehmen ihrer Antwort, und kam bis dahin kein Ereignis, geht der Fehler hierher. */
  readonly onError?: (error: unknown) => void
}

/**
 * `apply` bekommt den Stand und ob er als Ereignis kam (`true`) oder als Antwort.
 * Gibt das Abmelden zurück; danach kommt nichts mehr an, auch keine späte Antwort.
 */
export function followValue<T>(
  subscribe: (listener: (value: T) => void) => () => void,
  request: () => Promise<T>,
  apply: (value: T, fromEvent: boolean) => void,
  options: FollowOptions<T> = {}
): () => void {
  let heard = false
  let stopped = false
  let seen: number | undefined
  const take = (value: T): boolean => {
    if (!options.revision) return true
    const revision = options.revision(value)
    if (seen !== undefined && revision <= seen) return false
    seen = revision
    return true
  }
  const unsubscribe = subscribe((value) => {
    if (stopped) return
    heard = true
    if (take(value)) apply(value, true)
  })
  request()
    .then((value) => {
      // Ein Ereignis, das schneller war, ist neuer.
      if (stopped || heard) return
      if (take(value)) apply(value, false)
    })
    // Auch ein Fehler beim Übernehmen der Antwort geht an `onError`, nicht ins Leere.
    .catch((error: unknown) => {
      if (!stopped && !heard) options.onError?.(error)
    })
  return () => {
    stopped = true
    unsubscribe()
  }
}
