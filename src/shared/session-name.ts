/** Der Name, den der Nutzer einer Session gibt. */

/** Länger nimmt claude keinen Namen. */
const MAX_LENGTH = 200

/**
 * Der Name wird in eine PTY getippt. Steuerzeichen (auch Zeilenumbruch und
 * Escape), Zeilen- und Absatztrenner und unsichtbare Zeichen werden darum zu
 * Leerraum, wie claude es selbst tut. Ein `\` am Ende fällt weg: Danach machte
 * Enter eine neue Zeile, statt abzuschicken. Leer heißt: kein Name.
 */
export function cleanSessionName(raw: string): string {
  const oneLine = raw.replace(/[\p{C}\p{Zl}\p{Zp}\s]+/gu, ' ').trim()
  // Kein halbes Zeichenpaar am Ende.
  const short = oneLine.slice(0, MAX_LENGTH).replace(/[\ud800-\udbff]$/, '')
  return short.replace(/[\\ ]+$/, '')
}
