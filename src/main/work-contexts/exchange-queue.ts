import { createSerially } from '../../shared/util/serially'

/**
 * Ein Austausch je Arbeitskopie zur Zeit (Ticket 67/68, Prüfung S-69). Zwei Fenster können dieselbe
 * Datei zugleich exportieren oder importieren. Läsen beide Vorschau und offenen Versuch, bevor der erste
 * fertig ist, verwürfe oder übernähme der zweite den Versuch des ersten. Deshalb laufen Berechnung und
 * Schreiben eines Austauschs je Stand und Arbeitskopie nacheinander: Der zweite liest danach die neue Datei
 * und hält an der veränderten Bindung (`file`) an. Export und Import teilen eine Warteschlange.
 */
export type ExchangeQueue = <T>(id: string, checkoutId: string, work: () => Promise<T>) => Promise<T>

/** Führt `work` erst aus, wenn jeder frühere Austausch derselben Datei beendet ist. */
export function createExchangeQueue(): ExchangeQueue {
  const serially = createSerially()
  return (id, checkoutId, work) => serially(`${id}\u0000${checkoutId}`, work)
}
