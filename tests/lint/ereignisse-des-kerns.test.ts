/**
 * Regeln für den Ereigniskatalog (erweiterungen/14, ADR 0027, Q31, Q34) über
 * jeden Eintrag, und die Stelle, an der jedes Ereignis entsteht:
 *
 * - Name `<bereich>.<was-geschah>` in kebab-case, Hülle genau `name`, `id`, `at`, `payload`.
 * - Nutzlast nur aus Kennungen und Marken (Text nur mit `v.brand`), Picklisten
 *   und festen Werten; kein freier Text, keine Zahl, kein Inhalt.
 * - Nichts Hochfrequentes: keine Ausgabe, keine Eingabe, keine Tasten.
 * - Jedes Ereignis entsteht an genau einer Stelle in `src/main`, über den Port
 *   `EventSink` (`.publish('<name>', …)`), in der Datei, die `ORIGINS` nennt.
 *   Die Einträge des Katalogs selbst (zum Senden mit `publish` oder `broadcast`)
 *   nimmt nur der Sink `src/main/page/event-sink.ts`: Keine Route sendet am Sink vorbei.
 * - Eigene Ereignisse der Erweiterungen `ext.<id>.*` (erweiterungen/16) gibt nur
 *   der Katalog `src/main/ipc/plugins/extension-events.ts` dem Sink (`publishOwn`),
 *   nachdem er Absender und Manifest geprüft hat.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { coreEvents, type CoreEventName } from '@src/shared/contract/events'
import { CORE_EVENT_NAME, coreEvent } from '@src/shared/contract/events/define'
import { sources } from './quellen'

/** Ereignis → Stelle im Kern; dieselbe Tabelle steht in docs/architecture.md. */
const ORIGINS: Record<CoreEventName, string> = {
  'session.status-changed': 'src/main/sessions/activity.ts',
  'session.ended': 'src/main/sessions/activity.ts',
  'ticket.created': 'src/main/workflow/ticket-events.ts',
  'ticket.moved': 'src/main/workflow/ticket-events.ts',
  'ticket.changed': 'src/main/workflow/ticket-events.ts',
  'environment.opened': 'src/main/windows/windows.ts',
  'environment.closed': 'src/main/windows/windows.ts',
  'terminal.ended': 'src/main/terminal/terminals.ts',
  'files.changed': 'src/main/environment/environment-watch.ts',
  'extension.enabled': 'src/main/ipc/plugins/extension-switch-events.ts',
  'extension.disabled': 'src/main/ipc/plugins/extension-switch-events.ts'
}

/**
 * Ein Satz des Katalogs ist englisch (erweiterungen/20), wie die Beschreibungen der MCP-Werkzeuge: nur druckbare
 * ASCII-Zeichen, ein Punkt am Ende, keine häufigen deutschen Wörter.
 */
const GERMAN = /\b(der|die|das|ein|eine|ist|hat|nicht|und|oder|jetzt|mehr|einem|einer)\b/i
const englishSentence = (text: string): boolean => /^[A-Z][\x20-\x7e]+\.$/.test(text) && !GERMAN.test(text)

/** Was hochfrequent wäre (Q34): Ausgabe, Eingabe, Tasten, Fortschritt. */
const FREQUENT = /(data|output|input|key|keys|typed|progress|scroll|resize)$/

interface Inspectable {
  type: string
  entries?: Record<string, Inspectable>
  item?: Inspectable
  wrapped?: Inspectable
  pipe?: readonly { type: string }[]
}

/** Die Stellen einer Nutzlast, die gegen die Regel verstoßen, als Pfad. */
function violations(schema: Inspectable, path = 'payload'): string[] {
  switch (schema.type) {
    case 'object':
      return Object.entries(schema.entries ?? {}).flatMap(([key, entry]) => violations(entry, `${path}.${key}`))
    case 'optional':
      return violations(schema.wrapped!, path)
    case 'array':
      return violations(schema.item!, `${path}[]`)
    case 'picklist':
    case 'literal':
      return []
    case 'string':
      return schema.pipe?.some((action) => action.type === 'brand') ? [] : [`${path}: Text ohne Marke`]
    default:
      return [`${path}: ${schema.type}`]
  }
}

const mainFiles = sources
  .filter(({ file }) => file.startsWith('src/main/') && file.endsWith('.ts'))
  .map(({ file, text }) => ({ path: file, text }))
const SINK = 'src/main/page/event-sink.ts'

describe('Ereigniskatalog: Regeln für jeden Eintrag', () => {
  it.each(coreEvents.map((entry) => [entry.name, entry] as const))('%s', (name, entry) => {
    expect(name).toMatch(CORE_EVENT_NAME)
    expect(name.split('.')[1]).not.toMatch(FREQUENT)
    expect(entry.summary.length).toBeGreaterThan(10)
    expect(englishSentence(entry.summary), entry.summary).toBe(true)
    expect(violations(entry.payload as unknown as Inspectable)).toEqual([])
    const envelope = (entry.value as unknown as { pipe: Inspectable[] }).pipe[0]!
    expect(Object.keys(envelope.entries ?? {})).toEqual(['name', 'id', 'at', 'payload'])
  })

  it('die Regel erkennt freien Text, Zahlen und Inhalte', () => {
    const probe = coreEvent('probe.done', 'A probe is done.', {
      text: v.string(),
      count: v.number(),
      nested: v.object({ list: v.array(v.unknown()) })
    })
    expect(violations(probe.payload as unknown as Inspectable)).toEqual([
      'payload.text: Text ohne Marke',
      'payload.count: number',
      'payload.nested.list[]: unknown'
    ])
  })

  it('die Regel der Sprache erkennt deutsche Sätze', () => {
    expect(englishSentence('A running session has a different status.')).toBe(true)
    expect(englishSentence('Eine laufende Session hat einen anderen Status.')).toBe(false)
    expect(englishSentence('Ein Ordner wurde geändert.')).toBe(false)
    expect(englishSentence('no capital letter.')).toBe(false)
  })

  it('Terminal-Ausgabe und Tasten stehen nicht im Katalog (Q34)', () => {
    const names = coreEvents.map((entry) => entry.name as string)
    for (const frequent of ['terminal.data', 'terminal.output', 'terminal.input', 'terminal.key']) {
      expect(names).not.toContain(frequent)
    }
  })
})

describe('Ereigniskatalog: jedes Ereignis an genau einer Stelle, über den Sink', () => {
  it.each(Object.entries(ORIGINS))('%s entsteht nur in %s', (name, origin) => {
    const call = new RegExp(`\\.publish\\(\\s*'${name.replace('.', '\\.')}'`, 'g')
    const found = mainFiles.flatMap(({ path, text }) => (text.match(call) ?? []).map(() => path))
    expect(found).toEqual([origin])
  })

  it('die Einträge des Katalogs nimmt im Hauptprozess nur der Sink', () => {
    const catalog =
      /\b(coreEvents|coreEventEntry|sessionEvents|ticketEvents|environmentEvents|terminalEvents|fileEvents|extensionSwitchEvents)\b/
    const users = mainFiles.filter(({ path, text }) => path !== SINK && catalog.test(text)).map(({ path }) => path)
    expect(users).toEqual([])
  })

  it('ein Kanal des Katalogs wird nirgends als Text an publish oder broadcast gegeben', () => {
    const names = Object.keys(ORIGINS).join('|').replaceAll('.', '\\.')
    const raw = new RegExp(`\\.send\\(\\s*'(${names})'`)
    expect(mainFiles.filter(({ text }) => raw.test(text)).map(({ path }) => path)).toEqual([])
  })

  it('eigene Ereignisse der Erweiterungen gibt nur der Katalog dem Sink (erweiterungen/16)', () => {
    const callers = mainFiles.filter(({ text }) => /\.publishOwn\(/.test(text)).map(({ path }) => path)
    expect(callers).toEqual(['src/main/ipc/plugins/extension-events.ts'])
  })
})
