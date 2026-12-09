/**
 * „Nur die letzte Antwort zählt“: Jeder Aufruf der Rückgabe beginnt einen neuen Auftrag und gibt
 * eine Prüfung zurück, ob er noch der letzte ist. Eine ältere Antwort, die nach einer neueren
 * eintrifft, verwirft sich damit selbst. Ein Aufruf, dessen Prüfung keiner liest, macht alle
 * laufenden Aufträge ungültig (etwa eine Meldung, die den Stand ohnehin liefert).
 */
export function latest(): () => () => boolean {
  let last = 0
  return () => {
    const mine = ++last
    return () => mine === last
  }
}
