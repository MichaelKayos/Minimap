/**
 * Die Adresse der gerenderten HTML-Vorschau (`html-vorschau`, Spec 4.1). Sie
 * nennt keinen Pfad, nur ein Ticket des Hauptprozesses und eine Version, die
 * mit jeder Änderung der Datei steigt, damit der Rahmen neu lädt.
 */

/** Das eigene Schema der Vorschau. */
export const PREVIEW_SCHEME = 'minimap-preview'

/** Genau diese Form: Ticket als Host, Pfad `/`, wahlweise `?v=<Zahl>`. */
const FRAME_URL = new RegExp(`^${PREVIEW_SCHEME}://([0-9a-f]{64})/(?:\\?v=\\d+)?$`)

/** Ob die Vorschau die Datei gerendert zeigen kann: `.html` oder `.htm`, Groß/Klein egal. */
export function isHtmlFile(name: string): boolean {
  return /\.html?$/i.test(name)
}

/** Die Adresse für ein Ticket in dieser Version. */
export function frameUrl(ticket: string, version: number): string {
  return `${PREVIEW_SCHEME}://${ticket}/?v=${version}`
}

/** Nur genau diese Form, mit oder ohne `?v=<Zahl>`; das Ticket sind 64 Hex-Zeichen, klein. */
export function ticketOf(url: string): string | undefined {
  return FRAME_URL.exec(url)?.[1]
}
