/**
 * Eigenschaften der Leser und Schreiber von Ticket-Dateien (testarchitektur/76):
 * Frontmatter, Tracker-Zeilen wie `**Status:**` und Kriterien `- [ ]`. Die
 * Dokumente entstehen aus Bruchstücken der Ticket-Grammatik, damit Zufall die
 * Stellen trifft, an denen Leser und Schreiber sich einig sein müssen. Fester
 * `seed`: Jeder Lauf prüft dieselben Fälle.
 */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  changeStatus,
  frontmatterField,
  normalize,
  readTicket,
  removeField,
  scalar,
  setCriterion,
  setField,
  setStatus,
  splitMarkdown
} from '@src/shared/workflow/markdown'
import { entryPath } from '@src/shared/brands'

const params = { seed: 115, numRuns: 300 }
const path = entryPath('feature/issues/07-ticket.md')
const read = (markdown: string) => readTicket(path, markdown, 'hash')

/** Text innerhalb einer Zeile, auch mit fremden Zeichen (ohne Zeilenende). */
const inline = fc.string({ unit: 'binary', maxLength: 12 }).map((text) => text.replace(/[\r\n\u2028\u2029]/g, ' '))

const statusWord = fc.stringMatching(/^[a-z][a-z-]{0,14}$/)
/** Eine Statuszeile: das Wort, manchmal mit Kommentar dahinter. */
const statusLine = fc
  .tuple(statusWord, fc.option(inline.map((text) => text.trim())))
  .map(([word, note]) => (note ? `${word} — ${note}` : word))

const frontmatterLine = fc.oneof(
  statusWord.map((word) => `status: ${word}`),
  statusLine.map((line) => `status: ${JSON.stringify(line)}`),
  fc.constantFrom(
    'stage: review',
    'title: Titel',
    'description: "Ein: Text"',
    'type: bug',
    'references:\n  - docs/a.md\n  - "b c.md"',
    'sessions: []',
    'blocked_by: [02, sessions/28]',
    "epic: 'farm'",
    'archived_from: ready-for-agent',
    'leer:'
  ),
  fc.tuple(fc.stringMatching(/^[a-z_]{1,8}$/), inline).map(([key, value]) => `${key}: ${value}`)
)

const bodyLine = fc.oneof(
  { weight: 3, arbitrary: inline },
  {
    weight: 6,
    arbitrary: fc.constantFrom(
      '',
      '# 07: Ein Ticket',
      '# Titel',
      '## Abnahmekriterien',
      '## Comments',
      '## Kommentare',
      '### Notiz',
      '**Status:** ready-for-agent',
      'Status: needs-triage — wartet',
      '**Status:**',
      '**Type:** bug',
      '**Blocked by:** 02, sessions/28',
      '- [ ] Ein Kriterium',
      '- [x] Erledigt',
      '* [X] Mit Stern',
      '  - Prüfung: standard · manual',
      '  - Beleg: kaputt',
      '```',
      '~~~',
      '    ```ts',
      '---'
    )
  },
  { weight: 1, arbitrary: inline.map((text) => `- [ ] ${text}`) }
)

interface Doc {
  frontmatter: string[] | null
  body: string[]
  crlf: boolean
  bom: boolean
}

/** Jeder Schlüssel einmal: Doppelte Schlüssel sind kein gültiges YAML; `removeField` entfernt dort nur den ersten. */
const keyOf = (line: string) => /^[^:]*/.exec(line)?.[0] ?? line

const docs = fc.record({
  frontmatter: fc.option(fc.uniqueArray(frontmatterLine, { maxLength: 6, selector: keyOf })),
  body: fc.array(bodyLine, { maxLength: 20 }),
  crlf: fc.boolean(),
  bom: fc.boolean()
})

/** Das Dokument als Text der Datei, mit einheitlichem Zeilenende. */
function render({ frontmatter, body, crlf, bom }: Doc): string {
  const lines = frontmatter === null ? body : ['---', ...frontmatter, '---', ...body]
  const text = lines.join('\n') + '\n'
  return (bom ? '﻿' : '') + (crlf ? text.replace(/\n/g, '\r\n') : text)
}

const tickets = docs.map(render)
/** Beliebiger Text, auch mit einzelnem CR, BOM mitten im Text und Steuerzeichen. */
const anyText = fc.oneof(fc.string({ unit: 'binary', maxLength: 200 }), tickets)

/** Wert eines Felds so, wie die Leser ihn sehen. */
const fieldOf = (markdown: string, key: string) => {
  const value = frontmatterField(splitMarkdown(normalize(markdown)).frontmatter, key)
  return Array.isArray(value) ? value : scalar(value)
}

describe('Ticket-Dateien: nie eine Ausnahme', async () => {
  it('liest beliebigen Text als Ticket, ohne zu werfen', async () => {
    await fc.assert(
      fc.property(anyText, (text) => {
        const ticket = read(text)
        expect(ticket).toBeDefined()
        expect(typeof ticket?.status).toBe('string')
      }),
      params
    )
  })

  it('schreibt Status, Felder und Kriterien in beliebigen Text, ohne zu werfen', async () => {
    await fc.assert(
      fc.property(anyText, statusLine, inline, fc.nat(5), (text, status, value, index) => {
        expect(typeof setStatus(text, status)).toBe('string')
        expect(typeof changeStatus(text, read(text)?.statusText ?? '', status)).toBe('string')
        expect(typeof setField(text, 'stage', value)).toBe('string')
        expect(typeof removeField(text, 'stage')).toBe('string')
        expect(typeof setCriterion(text, index, true)).toBe('string')
      }),
      params
    )
  })
})

describe('Status: Schreiben, dann Lesen', async () => {
  it('liest das gesetzte Statuswort und die ganze Statuszeile zurück', async () => {
    await fc.assert(
      fc.property(tickets, statusLine, (text, line) => {
        const ticket = read(setStatus(text, line))
        expect(ticket?.status).toBe(/^[\w-]+/.exec(line)?.[0])
        expect(ticket?.statusText).toBe(line)
      }),
      params
    )
  })

  it('zweimal setzen gleicht einmal setzen mit dem letzten Wert', async () => {
    await fc.assert(
      fc.property(tickets, statusLine, statusLine, (text, first, second) => {
        expect(setStatus(setStatus(text, first), second)).toBe(setStatus(text, second))
      }),
      params
    )
  })

  it('ändert nur die Statuszeile; ohne eine kommt eine dazu, der Rest bleibt', async () => {
    await fc.assert(
      fc.property(tickets, statusLine, (text, line) => {
        const before = normalize(text).split('\n')
        const after = normalize(setStatus(text, line)).split('\n')
        const changed = after.filter((row, at) => row !== before[at])
        if (after.length === before.length) {
          expect(changed.length).toBeLessThanOrEqual(1)
          return
        }
        // Keine Statuszeile: Die neue Zeile (samt Leerzeilen) kommt dazu, sonst nichts.
        const added = after.findIndex((row) => row.endsWith(`Status:** ${line}`))
        expect(added).toBeGreaterThanOrEqual(0)
        const rest = [...after.slice(0, added), ...after.slice(added + 1)].filter((row) => row !== '')
        expect(rest).toEqual(before.filter((row) => row !== ''))
      }),
      params
    )
  })

  it('behält Zeilenende und BOM der Datei', async () => {
    await fc.assert(
      fc.property(docs, statusLine, (doc, line) => {
        const written = setStatus(render(doc), line)
        expect(written.startsWith('﻿')).toBe(doc.bom)
        expect(/(?<!\r)\n/.test(written)).toBe(!doc.crlf)
      }),
      params
    )
  })
})

describe('Frontmatter: Schreiben, dann Lesen', async () => {
  const keys = fc.constantFrom('stage', 'title', 'epic', 'archived_from', 'x')

  /** Beliebige Zeichen, dazu gehäuft solche, die Zeilen trennen oder YAML etwas bedeuten. */
  const values = fc.string({
    unit: fc.oneof(
      fc.string({ unit: 'binary', minLength: 1, maxLength: 1 }),
      fc.constantFrom('\u2028', '\u2029', '\u0085', '\r', '\n', '"', "'", ':', '#', '-', ' ', '\\', '\uFEFF')
    ),
    maxLength: 20
  })

  it('liest jeden gesetzten Text zurück, auch mit Sonderzeichen', async () => {
    await fc.assert(
      fc.property(tickets, keys, values, (text, key, value) => {
        expect(fieldOf(setField(text, key, value), key)).toBe(value)
      }),
      params
    )
  })

  it('lässt die übrigen Felder, wie sie waren', async () => {
    await fc.assert(
      fc.property(docs, keys, inline, (doc, key, value) => {
        const text = render(doc)
        const others = (doc.frontmatter ?? [])
          .map((row) => /^([a-z_]+):/.exec(row)?.[1])
          .filter((name): name is string => name !== undefined && name !== key)
        const written = setField(text, key, value)
        for (const name of others) expect(fieldOf(written, name)).toEqual(fieldOf(text, name))
      }),
      params
    )
  })

  it('setzen und wieder entfernen ergibt den Text ohne das Feld', async () => {
    await fc.assert(
      fc.property(tickets, keys, inline, (text, key, value) => {
        expect(fieldOf(removeField(setField(text, key, value), key), key)).toBe('')
      }),
      params
    )
  })
})

describe('Kriterien: Abhaken, dann Lesen', async () => {
  it('hakt genau das eine Kriterium an oder ab, die übrigen bleiben', async () => {
    await fc.assert(
      fc.property(tickets, fc.nat(8), fc.boolean(), (text, index, checked) => {
        const before = read(text)?.criteria ?? []
        const after = read(setCriterion(text, index, checked))?.criteria ?? []
        expect(after.length).toBe(before.length)
        after.forEach((criterion, at) => {
          expect(criterion.label).toBe(before[at]?.label)
          expect(criterion.checked).toBe(at === index ? checked : before[at]?.checked)
        })
      }),
      params
    )
  })
})

describe('Gegenbeispiele aus den Eigenschaften (testarchitektur/76)', () => {
  it('liest einen Wert mit Zeilentrenner U+2028 oder U+2029 ganz zurück', () => {
    const written = setField('# T\n', 'stage', 'a\u2028b\u2029')
    expect(written).toBe('---\nstage: "a\\u2028b\\u2029"\n---\n\n# T\n')
    expect(fieldOf(written, 'stage')).toBe('a\u2028b\u2029')
  })

  it('setzt den Status nicht unter eine Überschrift in einem Code-Block', () => {
    const written = setStatus('```\n# Titel\n', 'ready-for-agent')
    expect(written).toBe('\n**Status:** ready-for-agent\n\n```\n# Titel\n')
    expect(read(written)?.status).toBe('ready-for-agent')
    expect(setStatus(written, 'ready-for-agent')).toBe(written)
  })
})
