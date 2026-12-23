/** Ein fachlicher Bestand. Eine Änderung arbeitet synchron auf einer privaten Kopie.
 * undefined bricht ohne Schreiben ab. Der Adapter bestätigt erst nach erfolgreichem Ersetzen. */
export interface AtomicStore<T> {
  read(): { value: T | undefined } | { reason: 'unavailable' | 'corrupt' }
  change(apply: (current: T | undefined) => T | undefined): 'saved' | 'unchanged' | 'unavailable' | 'corrupt'
}
