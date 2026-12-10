/**
 * Entscheidungen des Bildfelds in „Neuer Bug“ (`NewTicketImages`,
 * workflow-board/42) ohne Vue: welche Bilder ein Einfügen aus der
 * Zwischenablage mitnimmt, ob ein Ziehen Dateien von außen trägt und wohin
 * der Fokus nach dem Entfernen eines Bildes geht.
 */

/** Was die Zwischenablage trägt, soweit es zählt. */
interface ClipboardLike {
  types: readonly string[]
  files: readonly File[]
}

/**
 * Die Dateien, die ein Einfügen mitnimmt, sonst `undefined` (dann bleibt es beim
 * normalen Einfügen): Text geht vor, damit Einfügen in Felder bleibt, wie es ist.
 */
export function pastedImages(data: ClipboardLike | null | undefined, disabled: boolean): File[] | undefined {
  if (disabled || !data || data.types.includes('text/plain')) return undefined
  return data.files.length ? [...data.files] : undefined
}

/** Nur Dateien von außen; Gezogenes aus der App (Explorer, Karten) bleibt unberührt. */
export const carriesFiles = (types: readonly string[] | undefined): boolean => !!types?.includes('Files')

/** Nach dem Entfernen steht der Fokus beim nächsten Bild, sonst beim davor; `undefined`, wenn keins bleibt („Bild auswählen …“). */
export function focusAfterRemove(removed: number, remaining: number): number | undefined {
  return remaining > 0 ? Math.min(removed, remaining - 1) : undefined
}
