/**
 * Der Text der angelegten Dateien (Spec anforderungen-importieren, Entscheidung 8),
 * gelesen mit dem echten Leser des Boards (`readTicket`, `featureInfo`).
 */
import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { messagesFor } from '@src/shared/i18n'
import { featureInfo, readTicket } from '@src/shared/workflow/markdown'
import { fileHeadings } from '@src/shared/workflow/prompt'
import { importedFrom } from '@src/shared/workflow/import/existing'
import type { PlannedFeature, PlannedTicket } from '@src/shared/workflow/import/plan-model'
import {
  importedBody,
  importedSpecMarkdown,
  importedTicketFile,
  importedTicketMarkdown,
  type ImportFileLabels
} from '@src/shared/workflow/import/render'

const labels: ImportFileLabels = {
  criteria: fileHeadings.de.criteria,
  ...messagesFor('de').workflow.requirementsImport.file
}

const ticket = (overrides: Partial<PlannedTicket> = {}): PlannedTicket => ({
  number: '03',
  title: 'Verlängern im Konto',
  description: 'Leser verlängern selbst.',
  ticketType: 'task',
  status: 'claimed',
  sourceId: 'PBI-101',
  sourcePath: 'Backlog/PBI-101 Verlängerung im Konto.md',
  body: 'Text.\n\n## Akzeptanzkriterien\n\n- [ ] Eins\n- [x] Zwei',
  origin: [
    { key: 'status', value: 'In Progress' },
    { key: 'type', value: 'PBI' }
  ],
  ...overrides
})

const read = (markdown: string, number = '03') =>
  readTicket(entryPath(`.scratch/f/issues/${number}-x.md`), markdown, 'h')!

describe('Ticket aus dem Import', () => {
  it('Herkunft ohne leere Werte; bleibt nichts, entfällt der Abschnitt', () => {
    const some = importedTicketMarkdown(
      ticket({
        origin: [
          { key: 'moscow', value: 'Must' },
          { key: 'assignee', value: '' },
          { key: 'tags', value: '  ' }
        ]
      }),
      labels
    )
    expect(some).toContain('## Herkunft\n\n- moscow: Must\n')
    expect(some).not.toContain('assignee')
    expect(some).not.toContain('tags')
    const none = importedTicketMarkdown(ticket({ origin: [{ key: 'assignee', value: '' }] }), labels)
    expect(none).not.toContain('## Herkunft')
  })

  it('ein Ticket eines eingestellten Features trägt sunset_from; das Board liest es zum Wiederbeleben', () => {
    const markdown = importedTicketMarkdown(ticket({ status: 'wontfix', sunsetFrom: 'claimed' }), labels)
    expect(markdown).toContain('sunset_from: "claimed"')
    expect(read(markdown)).toMatchObject({ status: 'wontfix', sunsetFrom: 'claimed' })
  })

  it('hat das Format des Trackers: Trackerzeilen, Frontmatter nur imported_from und source_id, Herkunft vor Comments', () => {
    expect(importedTicketMarkdown(ticket({ partOf: '01' }), labels)).toBe(
      [
        '---',
        'imported_from: "Backlog/PBI-101 Verlängerung im Konto.md"',
        'source_id: "PBI-101"',
        '---',
        '',
        '# 03: Verlängern im Konto',
        '',
        '**What to build:** Leser verlängern selbst.',
        '',
        '**Type:** task',
        '',
        '**Status:** claimed',
        '',
        'Teil von #01',
        '',
        'Text.',
        '',
        '## Abnahmekriterien',
        '',
        '- [ ] Eins',
        '- [x] Zwei',
        '',
        '## Herkunft',
        '',
        '- status: In Progress',
        '- type: PBI',
        '',
        '## Comments',
        ''
      ].join('\n')
    )
  })

  it('das Board liest Titel, Status, Typ, Beschreibung und Kriterien; die Herkunft überstimmt nichts', () => {
    const read1 = read(importedTicketMarkdown(ticket(), labels))
    expect(read1).toMatchObject({
      title: 'Verlängern im Konto',
      status: 'claimed',
      type: 'task',
      description: 'Leser verlängern selbst.',
      criteria: [
        { checked: false, label: 'Eins' },
        { checked: true, label: 'Zwei' }
      ]
    })
    expect(read1.sections.map(({ heading }) => heading)).toEqual([])
  })

  it('Trackerzeilen im Quelltext überstimmen weder Status noch Beschreibung noch Abhängigkeiten', () => {
    const body = [
      '**Status:** Done',
      'Type: bug',
      'What to build: etwas anderes',
      '**Blocked by:** 01, 02',
      '',
      '```',
      'Status: im Code bleibt es',
      '```',
      '- [ ] Kriterium'
    ].join('\n')
    const markdown = importedTicketMarkdown(ticket({ description: '', body }), labels)
    const read1 = read(markdown)
    expect(read1).toMatchObject({ status: 'claimed', type: 'task', description: '', blockedBy: [] })
    expect(read1.criteria.map(({ label }) => label)).toEqual(['Kriterium'])
    expect(markdown).toContain('```\nStatus: im Code bleibt es\n```')
  })

  it('maskiert nur, was der Leser nach den eigenen Zeilen noch läse, und unsichtbar (Entität statt Backslash)', () => {
    const body = ['**Status:** Done', 'Type: bug', 'What to build: etwas anderes', 'Blocked by: 01'].join('\n')
    const markdown = importedTicketMarkdown(ticket({ description: '', body }), labels)
    // Status und Typ stehen schon als Trackerzeilen davor; der Leser nimmt die erste: Sie bleiben wörtlich.
    expect(markdown).toContain('**Status:** Done\nType: bug\n')
    expect(markdown).toContain('What to build&#58; etwas anderes\nBlocked by&#58; 01')
    expect(markdown).not.toContain('\\')
    expect(read(markdown)).toMatchObject({ status: 'claimed', type: 'task', description: '', blockedBy: [] })
  })

  it('ein offener Code-Block der Quelle wird geschlossen, die Kriterien davor zählen', () => {
    const markdown = importedTicketMarkdown(ticket({ body: '- [ ] Vorher\n\n```js\nconst a = 1' }), labels)
    const read1 = read(markdown)
    expect(read1.criteria.map(({ label }) => label)).toEqual(['Vorher'])
    expect(read1.comments).toBe('')
  })

  it('ein eigener Kommentar-Abschnitt der Quelle ändert den Status nicht', () => {
    const markdown = importedTicketMarkdown(ticket({ body: '## Kommentare\n\nStatus: resolved' }), labels)
    expect(read(markdown).status).toBe('claimed')
  })

  it('ohne Beschreibung, Quell-ID und übrige Frontmatter entfallen ihre Zeilen', () => {
    const markdown = importedTicketMarkdown(
      ticket({ description: '  ', sourceId: undefined, origin: [], body: '' }),
      labels
    )
    expect(markdown).not.toContain('What to build')
    expect(markdown).not.toContain('source_id')
    expect(markdown).not.toContain('## Herkunft')
    expect(markdown.endsWith('**Status:** claimed\n\n## Comments\n')).toBe(true)
  })

  it('englische Überschriften in der Sprache der App', () => {
    const english: ImportFileLabels = {
      criteria: fileHeadings.en.criteria,
      ...messagesFor('en').workflow.requirementsImport.file
    }
    const markdown = importedTicketMarkdown(ticket({ partOf: '02' }), english)
    expect(markdown).toContain('Part of #02')
    expect(markdown).toContain('## Acceptance criteria\n')
    expect(markdown).toContain('## Origin\n')
    expect(importedBody('### Acceptance Criteria', 'Abnahmekriterien')).toBe('### Abnahmekriterien')
  })

  it('imported_from kommt mit Umlauten und Anführungszeichen unverändert zurück', () => {
    const path = 'Domäne/„Zitat" Pfad: #1.md'
    expect(importedFrom(importedTicketMarkdown(ticket({ sourcePath: path }), labels))).toBe(path)
  })

  it('Dateiname aus Nummer und Titel', () => {
    expect(importedTicketFile({ number: '07', title: 'Öffnungszeiten prüfen!' })).toBe('07-oeffnungszeiten-pruefen.md')
    expect(importedTicketFile({ number: '08', title: '???' })).toBe('08-ticket.md')
  })
})

describe('spec.md aus dem Import', () => {
  const feature = (overrides: Partial<PlannedFeature> = {}): PlannedFeature => ({
    folder: 'online-verlaengerung',
    title: 'Online-Verlängerung',
    description: 'Verlängern ohne\nTheke.',
    epic: 'ausleihe-digital',
    sunset: false,
    sourcePath: 'Features/Online-Verlängerung.md',
    body: 'Beschreibung.\n\nStatus: New',
    origin: [{ key: 'status', value: 'New' }],
    tickets: [],
    ...overrides
  })

  it('hat title, description, epic und imported_from; Titel als Überschrift, Text und Herkunft darunter', () => {
    expect(importedSpecMarkdown(feature(), labels)).toBe(
      [
        '---',
        'title: "Online-Verlängerung"',
        'description: "Verlängern ohne Theke."',
        'epic: "ausleihe-digital"',
        'imported_from: "Features/Online-Verlängerung.md"',
        '---',
        '',
        '# Online-Verlängerung',
        '',
        'Beschreibung.',
        '',
        'Status&#58; New',
        '',
        '## Herkunft',
        '',
        '- status: New',
        ''
      ].join('\n')
    )
  })

  it('das Board liest Titel, Beschreibung, Epic; sunset nur, wenn der Status auf wontfix fiel', () => {
    expect(featureInfo('x', importedSpecMarkdown(feature(), labels))).toMatchObject({
      title: 'Online-Verlängerung',
      description: 'Verlängern ohne Theke.',
      epic: 'ausleihe-digital',
      sunset: false
    })
    const sunset = featureInfo('x', importedSpecMarkdown(feature({ sunset: true, body: 'Status: active' }), labels))
    expect(sunset.sunset).toBe(true)
    // Ohne eigene Statuszeile läse das Board eine im Text: Sie ist maskiert.
    const active = featureInfo(
      'x',
      importedSpecMarkdown(feature({ body: 'Status: sunset\nSunset reason: alt' }), labels)
    )
    expect(active.sunset).toBe(false)
  })

  it('das Feature „Ohne Feature“ trägt einen Marker in der Frontmatter, unabhängig von der Sprache', () => {
    const { sourcePath: _path, body: _body, origin: _origin, ...rest } = feature({ title: 'Without feature' })
    const markdown = importedSpecMarkdown({ ...rest, epic: undefined, bucket: 'without-feature' }, labels)
    expect(markdown).toContain('imported_bucket: "without-feature"\n')
    expect(importedFrom(markdown)).toBe('')
  })

  it('ohne Epic und ohne Quelle („Ohne Feature“) fehlen die Zeilen', () => {
    const { sourcePath: _path, body: _body, origin: _origin, ...rest } = feature({ description: '' })
    const markdown = importedSpecMarkdown({ ...rest, epic: undefined }, labels)
    expect(markdown).toBe('---\ntitle: "Online-Verlängerung"\ndescription: ""\n---\n\n# Online-Verlängerung\n')
    expect(importedFrom(markdown)).toBe('')
  })
})
