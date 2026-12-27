/**
 * Lesen des Journals (erweiterungen/15), mit Node allein, ohne Electron und
 * ohne laufende App: so liest `since` im Kern, und so kann die CLI
 * (the-minimap-cli) es nachbauen (Format in `docs/ereignisse.md`). Nur ganze
 * Zeilen zählen (mit `\n` am Ende); eine Zeile, die kein Ereignis des Katalogs
 * ist (kaputt, halb geschrieben, aus einer anderen Fassung), wird übersprungen.
 * Eigene Ereignisse der Erweiterungen `ext.<id>.*` (erweiterungen/16) liest es
 * roh mit, in ihrer Hülle (Nutzlast aus Wörtern): Ohne App weiß der Leser nicht,
 * welche Erweiterung sie heute noch erklärt. Das entscheidet nur `since` im Kern.
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
import type { CoreEvent } from '../../../shared/contract/events'
import { anyEventSchema } from '../../../shared/contract/events/extension'
import { isRecord } from '../../../shared/util/as-object'
import { byAge, fileName, journalFile } from './files'

/** Die Dateien des Journals in `folder`, älteste zuerst; ein fehlender Ordner hat keine. */
async function journalFiles(folder: string): Promise<string[]> {
  const names = await readdir(folder).catch(() => [])
  return names
    .flatMap((name) => journalFile(name) ?? [])
    .sort(byAge)
    .map(fileName)
}

/** Jede ganze Zeile des Journals, in der Reihenfolge; eine Datei, die nicht zu lesen ist, fehlt. */
export async function* journalLines(folder: string): AsyncGenerator<string> {
  for (const name of await journalFiles(folder)) {
    const text = await readFile(join(folder, name), 'utf8').catch(() => '')
    const lines = text.split('\n')
    // Das Stück nach dem letzten `\n` ist noch nicht (oder nie ganz) geschrieben.
    lines.pop()
    yield* lines
  }
}

/** Das Ereignis einer Zeile, oder `undefined`, wenn sie keins des Katalogs und kein eigenes einer Erweiterung ist. */
export function parseJournalLine(line: string): CoreEvent | undefined {
  let value: unknown
  try {
    value = JSON.parse(line)
  } catch {
    return undefined
  }
  const parsed = v.safeParse(anyEventSchema, withSessionKind(value))
  return parsed.success ? parsed.output : undefined
}

/**
 * Zeilen von `session.*` vor session-ereignisse/01 (bis 18. Dezember 2026) haben kein `kind`. Damals gab es nur
 * Sessions aus `claude agents`: Sie gelten als `kind: 'cli'`, statt beim Nachlesen still wegzufallen (ADR 0027).
 */
function withSessionKind(value: unknown): unknown {
  if (!isRecord(value) || typeof value['name'] !== 'string' || !value['name'].startsWith('session.')) return value
  const payload = value['payload']
  if (!isRecord(payload) || 'kind' in payload) return value
  return { ...value, payload: { ...payload, kind: 'cli' } }
}

/** Alle Ereignisse des Journals in `folder`, in der Reihenfolge, wie die CLI sie ohne App liest. */
export async function readJournal(folder: string): Promise<CoreEvent[]> {
  const events: CoreEvent[] = []
  for await (const line of journalLines(folder)) {
    const event = parseJournalLine(line)
    if (event) events.push(event)
  }
  return events
}
