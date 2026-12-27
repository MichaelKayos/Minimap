/**
 * Der interne Verweis auf eine Interaktion im Terminal (agent-driven-interactions/34, bedienung.md „Direktlink in
 * der Terminal-Session“, E5): `minimap://interaction/<id>`, als Link des Programms (OSC 8) mit dem Titel als Text
 * oder als sichtbarer Text. Er trägt nur die Interaktions-ID, keine Zugangsdaten und keine Session; welche
 * Session und Umgebung die Interaktion hat, prüft die App beim Öffnen. Das Schema ist ein anderes als das der
 * Gäste (`minimap-interaction:`) und führt nie in den Browser.
 */
import { interactionIdFrom, type InteractionId } from './ids'

const PREFIX = 'minimap://interaction/'

/** Der Verweis auf eine Interaktion. */
export const interactionLink = (id: InteractionId): string => `${PREFIX}${id}`

/** Die Interaktion eines Verweises; alles andere (weitere Pfadteile, Abfrage, Anker, ungültige ID) ist keiner. */
export function interactionOfLink(uri: string): InteractionId | undefined {
  if (uri.slice(0, PREFIX.length).toLowerCase() !== PREFIX) return undefined
  return interactionIdFrom(uri.slice(PREFIX.length))
}

/** Ein Verweis im sichtbaren Text: wo er steht (UTF-16, Ende ausschließlich) und was er nennt. */
interface FoundLink {
  start: number
  end: number
  uri: string
}

const IN_TEXT = /minimap:\/\/interaction\/[a-zA-Z0-9_.-]+/gi

/** Die Verweise in einer Zeile; ein Punkt am Ende gehört zum Satz, nicht zur ID. */
export function interactionLinksIn(text: string): FoundLink[] {
  return [...text.matchAll(IN_TEXT)].flatMap((match) => {
    const uri = match[0].replace(/\.+$/, '')
    return interactionOfLink(uri) ? [{ start: match.index, end: match.index + uri.length, uri }] : []
  })
}
