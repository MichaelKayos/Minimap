/**
 * Regeln für den Ereigniskatalog (erweiterungen/14, ADR 0027, Q31, Q34) über
 * jeden Eintrag, und die Stelle, an der jedes Ereignis entsteht:
 *
 * - Name `<bereich>.<was-geschah>` in kebab-case, Hülle genau `name`, `id`, `at`, `payload`.
 * - Nutzlast nur aus Kennungen und Marken (Text nur mit `v.brand`), Picklisten
 *   und festen Werten; kein freier Text, keine Zahl, kein Inhalt.
 * - Nichts Hochfrequentes: keine Ausgabe, keine Eingabe, keine Tasten.
 * - Jedes Ereignis hat ein Beispiel (`example`, architecture/126), das sein Schema besteht.
 * - Jedes Ereignis entsteht an genau einer Stelle in `src/main`, über den Port
 *   `EventSink` (`.publish('<name>', …)`), in der Datei, die `ORIGINS` nennt
 *   (`tests/support/event-origins.ts`, auch Quelle der Herkunft im Katalog der Doku).
 *   Die Einträge des Katalogs selbst (zum Senden mit `publish` oder `broadcast`)
 *   nimmt nur der Sink `src/main/page/event-sink.ts`: Keine Route sendet am Sink vorbei.
 * - Eigene Ereignisse der Erweiterungen `ext.<id>.*` (erweiterungen/16) gibt nur
 *   der Katalog `src/main/ipc/plugins/extension-events.ts` dem Sink (`publishOwn`),
 *   nachdem er Absender und Manifest geprüft hat.
 * - Jedes Ereignis gehört dem Kern (`core`) oder einer Kern-Erweiterung (architecture/123,
 *   ADR 0033); das sagt die erste Spalte von `ORIGINS`. Eines einer Kern-Erweiterung
 *   entsteht in ihrem Haupt-Teil (`src/main/ipc/plugins/<id>/`, `PluginScope.publish`),
 *   und nur `src/main/ipc/plugins/plugin-events.ts` gibt es dem Sink (`publishPlugin`).
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { coreEvents, eventOwner } from '@src/shared/contract/events'
import { CORE_EVENT_NAME, coreEvent } from '@src/shared/contract/events/define'
import { branchName, checkoutId, commitHash } from '@src/shared/git/checkout-ids'
import { ORIGINS } from '@tests/support/event-origins'
import { sources } from './quellen'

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
  options?: readonly Inspectable[]
  pipe?: readonly { type: string }[]
}

/** Die Teile eines zusammengesetzten Schemas mit ihrem Pfad. */
const PARTS: Record<string, (schema: Inspectable, path: string) => (readonly [Inspectable, string])[]> = {
  object: (schema, path) => Object.entries(schema.entries ?? {}).map(([key, entry]) => [entry, `${path}.${key}`]),
  optional: (schema, path) => [[schema.wrapped!, path]],
  variant: (schema, path) => (schema.options ?? []).map((option) => [option, path]),
  array: (schema, path) => [[schema.item!, `${path}[]`]]
}

/** Die Stellen einer Nutzlast, die gegen die Regel verstoßen, als Pfad. */
function violations(schema: Inspectable, path = 'payload'): string[] {
  const parts = PARTS[schema.type]
  if (parts) return parts(schema, path).flatMap(([part, at]) => violations(part, at))
  if (schema.type === 'picklist' || schema.type === 'literal') return []
  if (schema.type !== 'string') return [`${path}: ${schema.type}`]
  return schema.pipe?.some((action) => action.type === 'brand') ? [] : [`${path}: Text ohne Marke`]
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

  it.each(coreEvents.map((entry) => [entry.name, entry] as const))(
    '%s hat ein Beispiel, das sein Schema besteht (architecture/126)',
    (name, entry) => {
      expect(entry.example, name).toBeDefined()
      const parsed = v.safeParse(entry.payload, entry.example)
      expect(parsed.issues?.map((issue) => v.getDotPath(issue) ?? issue.message) ?? [], name).toEqual([])
    }
  )

  it('die Regel erkennt freien Text, Zahlen und Inhalte', () => {
    const probe = coreEvent(
      'probe.done',
      'A probe is done.',
      {
        text: v.string(),
        count: v.number(),
        nested: v.object({ list: v.array(v.unknown()) })
      },
      { text: 'done', count: 1, nested: { list: [] } }
    )
    expect(violations(probe.payload as unknown as Inspectable)).toEqual([
      'payload.text: Text ohne Marke',
      'payload.count: number',
      'payload.nested.list[]: unknown'
    ])
  })

  it('Branch-Namen, Commit-Hashes und Arbeitskopien sind Kennungen mit eigenem Schema, kein freier Text (architecture/131)', () => {
    for (const schema of [branchName, commitHash, checkoutId]) {
      expect(violations(schema as unknown as Inspectable)).toEqual([])
    }
    const accepts = (schema: v.GenericSchema, value: string) => v.is(schema, value)
    for (const name of ['main', 'feature/x', 'minimap/board-2', '']) expect(accepts(branchName, name), name).toBe(true)
    for (const text of ['zwei Wörter', 'a..b', '-x', 'x.lock', 'a:b', 'x/', 'Fix: login\nmore', 'x'.repeat(256)]) {
      expect(accepts(branchName, text), text).toBe(false)
    }
    expect(accepts(commitHash, 'a'.repeat(40))).toBe(true)
    expect(accepts(commitHash, 'a'.repeat(64))).toBe(true)
    for (const text of ['abc1234', 'A'.repeat(40), 'g'.repeat(40), 'a'.repeat(41)]) {
      expect(accepts(commitHash, text), text).toBe(false)
    }
    for (const id of ['', 'board-2']) expect(accepts(checkoutId, id), id).toBe(true)
    for (const path of ['/repo/wt', 'C:\\wt', '../wt', '.', '..', 'a\u0000b'])
      expect(accepts(checkoutId, path), path).toBe(false)
  })

  it('die Regel der Sprache erkennt deutsche Sätze', () => {
    expect(englishSentence('A session has a different status.')).toBe(true)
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
  it.each(Object.entries(ORIGINS))('%s gehört %s', (name, [extension, origin]) => {
    expect(eventOwner(name)).toBe(extension)
    // Eines einer Kern-Erweiterung entsteht in ihrem Haupt-Teil, eines des Kerns außerhalb jeder Erweiterung.
    if (extension === 'core') expect(origin).not.toMatch(/^src\/main\/ipc\/plugins\/[^/]+\//)
    else expect(origin.startsWith(`src/main/ipc/plugins/${extension}/`), origin).toBe(true)
  })

  it.each(Object.entries(ORIGINS).map(([name, [, origin]]) => [name, origin]))(
    '%s entsteht nur in %s',
    (name, origin) => {
      const call = new RegExp(`\\.publish\\(\\s*'${name.replace('.', '\\.')}'`, 'g')
      const found = mainFiles.flatMap(({ path, text }) => (text.match(call) ?? []).map(() => path))
      expect(found).toEqual([origin])
    }
  )

  it('die Einträge des Katalogs nimmt im Hauptprozess nur der Sink', () => {
    const catalog =
      /\b(coreEvents|kernelEvents|coreEventEntry|sessionEvents|ticketEvents|environmentEvents|terminalEvents|fileEvents|extensionSwitchEvents|workflowEvents|accessEvents)\b/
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

  it('Ereignisse der Kern-Erweiterungen gibt nur ihr Katalog dem Sink (architecture/123)', () => {
    const callers = mainFiles.filter(({ text }) => /\.publishPlugin\(/.test(text)).map(({ path }) => path)
    expect(callers).toEqual(['src/main/ipc/plugins/plugin-events.ts'])
  })
})
