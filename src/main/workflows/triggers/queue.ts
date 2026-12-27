/**
 * Die Warteschlange der Auslöser einer Umgebung: Wecken, Öffnen, Uhr, Nachholen, Ein- und Ausschalten laufen
 * nacheinander. Zwei Durchgänge über dieselbe Aktivierung verlören sonst einen am Wechsel ihrer `nonce`, und ein Ereignis
 * kommt nicht wie ein Poll noch einmal. Was hier läuft, ruft nichts Eingereihtes auf, sonst wartete es auf sich selbst.
 */
export function createQueue() {
  let tail: Promise<unknown> = Promise.resolve()
  return function serially<A extends unknown[], R>(work: (...args: A) => R | Promise<R>) {
    return (...args: A): Promise<R> => {
      const next = tail.then(() => work(...args))
      tail = next.catch(() => undefined)
      return next
    }
  }
}
