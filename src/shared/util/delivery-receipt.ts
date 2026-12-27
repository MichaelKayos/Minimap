/** Der Beleg einer Zustellung: unter welchem Schlüssel welcher Inhalt angenommen wurde. */
export interface DeliveryReceipt {
  key: string
  fingerprint: string
}

/**
 * Die eine Regel für „genau einmal“ (agent-inbox/59): Gleicher Schlüssel und gleicher Fingerabdruck ergeben, was
 * schon belegt ist (`known`), ein anderer Fingerabdruck ist ein Konflikt, ein unbekannter Schlüssel bekommt einen
 * neuen Beleg (`fresh`). Reine Funktion: Den neuen Beleg speichert der Aufrufer, nach seinen eigenen Prüfungen.
 */
export function deliveryReceipt<T>(
  key: string,
  fingerprint: string,
  saved: (key: string) => { fingerprint: string; value: T } | undefined
): { known: T } | { fresh: DeliveryReceipt } | { reason: 'conflict' } {
  const prior = saved(key)
  if (!prior) return { fresh: { key, fingerprint } }
  return prior.fingerprint === fingerprint ? { known: prior.value } : { reason: 'conflict' }
}
