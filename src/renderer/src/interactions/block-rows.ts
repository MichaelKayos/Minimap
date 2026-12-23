/**
 * Die Bausteine unter „Komponenten“ (agent-driven-interactions/23; Q61, Q70, Q79): je registriertem Kurztyp sein Name
 * aus dem Katalog der Sprache und der kopierbare MCP-Aufruf aus get_docs `quick/<typ>` (Ticket 46) mit der Antwort,
 * die der Agent bekäme. Dieselben Beispiele wie für Agenten, damit der Katalog nie etwas anderes zeigt als der Server.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import { quickExampleOf } from '../../../shared/interactions/docs/quick-example'
import { QUICK_TYPE_NAMES, type QuickTypeName } from '../../../shared/interactions/quick'

interface BlockRow {
  type: QuickTypeName
  name: string
  /** Die Argumente von create_interaction als JSON. */
  call: string
  /** Die Nutzlast des Ereignisses `answer` zum Beispiel; fehlt bei informierenden Typen. */
  answer?: string
}

const json = (value: unknown): string => JSON.stringify(value, null, 2)

export function blockRows(words: Pick<InteractionMessages, 'block'>): BlockRow[] {
  return QUICK_TYPE_NAMES.map((type) => {
    const example = quickExampleOf(type)
    return {
      type,
      name: words.block[type],
      call: json({ name: example.call.name, arguments: example.call.arguments }),
      ...(example.answer && { answer: json(example.answer) })
    }
  })
}
