import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { noteText, patchNoteText, readNoteText } from '@src/main/studio/note-file'
import type { Note } from '@src/shared/studio/note'

const fixtures = join(__dirname, '../../../../fixtures/design-studio')
const fixture = (path: string): string => readFileSync(join(fixtures, path), 'utf8')

const fresh: Note = {
  id: 'an-01m9k00000000000aa',
  prototype: 'pr-01m9fh5nt0garhjtdh',
  createdAt: '2026-12-12T09:00:00.000Z',
  revision: 1,
  route: '/kunden',
  viewport: { width: 1440, height: 900 },
  review: 'open',
  targets: [
    {
      role: 'button',
      name: '+ Neu',
      testId: 'create-customer',
      tag: 'button',
      classes: ['primary'],
      ancestors: [{ role: 'banner', name: '', key: 'top' }],
      path: 'main > header > button',
      box: { x: 10, y: 20, width: 80, height: 32 }
    }
  ],
  pageKeys: ['create-customer', 'search'],
  comment: 'Beschriftung ausschreiben.'
}

describe('Text einer Rückmeldung (Spike 07 §1, §2)', () => {
  it('schreibt und liest eine Rückmeldung, deren Ziele und Schlüssel alle Grenzen ausschöpfen', () => {
    const filled = (length: number): string => '\\"'.repeat(length).slice(0, length)
    const target = () => ({
      role: filled(64),
      name: filled(200),
      testId: filled(256),
      htmlId: filled(256),
      tag: filled(64),
      classes: Array.from({ length: 64 }, () => filled(256)),
      ancestors: Array.from({ length: 3 }, () => ({ role: filled(64), name: filled(200), key: filled(256) })),
      path: filled(500),
      box: { x: -999_999.5, y: -999_999.5, width: 999_999.5, height: 999_999.5 },
      confirmed: true as const
    })
    const full: Note = {
      ...fresh,
      route: '/' + filled(2047),
      targets: Array.from({ length: 8 }, target),
      pageKeys: Array.from({ length: 200 }, () => filled(256))
    }
    const source = noteText(full)
    if (source === undefined) throw new Error('nicht geschrieben')
    expect(readNoteText(source)).toEqual({ kind: 'ok', note: full })
    expect(patchNoteText(source.replaceAll('\n', '\r\n'), { review: 'resolved' })).toMatchObject({ revision: 2 })
  })

  it('liest jede Rückmeldung aus cases.json wie erwartet', () => {
    const cases = JSON.parse(fixture('cases.json')) as { results: Record<string, { kind?: string; reason?: string }> }
    const notes = Object.entries(cases.results).filter(([path]) => /\/an-[^/]+\.md$/.test(path))
    expect(notes.length).toBeGreaterThanOrEqual(6)
    for (const [path, expected] of notes) {
      const read = readNoteText(fixture(path))
      if (expected.reason) expect(read, path).toEqual({ reason: expected.reason })
      else expect('kind' in read && read.kind, path).toBe(expected.kind)
    }
  })

  it('liest Felder, Ziele und Bereich der Beispieldateien', () => {
    const element = readNoteText(fixture('studio/notes/an-01m9j631vryj1tbam6.md'))
    expect(element).toMatchObject({
      kind: 'ok',
      note: {
        id: 'an-01m9j631vryj1tbam6',
        revision: 2,
        review: 'open',
        targets: [{ role: 'button', name: '+ Neu', testId: 'create-customer' }]
      }
    })
    const area = readNoteText(fixture('studio/notes/an-01m9j6fccr5vx1ywcy.md'))
    expect(area).toMatchObject({
      kind: 'ok',
      note: { review: 'in-review', area: { x: 0, y: 212, width: 390, height: 96, scrollY: 0 } }
    })
  })

  it('liest eine neuere Fassung nur als Vorschau', () => {
    expect(readNoteText(fixture('newer/an-01m9j9a1b2c3d4e5f6.md'))).toMatchObject({
      kind: 'newer',
      preview: { schemaVersion: 2, id: 'an-01m9j9a1b2c3d4e5f6', revision: 4, route: '/kunden' }
    })
  })

  it('eine Zeile ======= allein ist kein Konflikt, das Markenpaar schon', () => {
    expect(readNoteText(fixture('edge/an-01m9jd00000000000c.md'))).toMatchObject({ kind: 'ok' })
    expect(readNoteText(fixture('broken/an-01m9ja00000000000a.md'))).toEqual({ reason: 'conflicted' })
  })

  it('review kennt nur open, in-review und resolved; Ziele und Bereich zugleich sind ungültig', () => {
    const source = fixture('studio/notes/an-01m9j631vryj1tbam6.md')
    expect(readNoteText(source.replace('review: open', 'review: assigned'))).toEqual({ reason: 'invalid-fields' })
    const both = source.replace('review: open', 'review: open\narea:\n  x: 0\n  y: 0\n  width: 10\n  height: 10')
    expect(readNoteText(both)).toEqual({ reason: 'invalid-fields' })
  })

  it('schreibt eine neue Rückmeldung, die sich gleich liest, ohne Nummer, Zustellung oder Aufnahme', () => {
    const source = noteText(fresh)
    expect(source).toBeDefined()
    const read = readNoteText(source!)
    expect(read).toMatchObject({
      kind: 'ok',
      note: { ...fresh, targets: [expect.objectContaining({ testId: 'create-customer' })] }
    })
    expect(source).toContain('testid: create-customer')
    expect(source).not.toMatch(/capture|session|assigned|number|cp-/)
  })

  it('legt ohne Ziel und ohne Bereich nichts an, ebenso keinen zu langen Kommentar', () => {
    expect(noteText({ ...fresh, targets: undefined })).toBeUndefined()
    expect(noteText({ ...fresh, comment: 'x'.repeat(2001) })).toBeUndefined()
    expect(noteText({ ...fresh, comment: '   ' })).toBeUndefined()
  })

  it('ändern behält fremde Schlüssel und YAML-Kommentare, die Revision steigt um 1', () => {
    const source = fixture('studio/notes/an-01m9j631vryj1tbam6.md').replace(
      'review: open',
      'review: open\nreviewer_hint: Maria # von Hand'
    )
    const patched = patchNoteText(source, { comment: 'Neuer Text.', review: 'resolved' })
    expect(patched).toMatchObject({ revision: 3 })
    const text = 'text' in patched ? patched.text : ''
    expect(text).toContain('reviewer_hint: Maria # von Hand')
    expect(text).toContain('revision: 3')
    expect(readNoteText(text)).toMatchObject({ kind: 'ok', note: { comment: 'Neuer Text.', review: 'resolved' } })
  })

  it('Neuzuordnung ersetzt die Ziele und die Schlüssel der Seite, als neue Revision (design-studio/19)', () => {
    const source = fixture('studio/notes/an-01m9j631vryj1tbam6.md')
    const targets = [{ role: 'button', name: 'Kunde anlegen', testId: 'create', path: 'main > button', tag: 'button' }]
    const patched = patchNoteText(source, { targets, pageKeys: ['create', 'search'] })
    const text = 'text' in patched ? patched.text : ''
    expect(patched).toMatchObject({ revision: 3 })
    expect(readNoteText(text)).toMatchObject({
      kind: 'ok',
      note: { revision: 3, targets, pageKeys: ['create', 'search'], comment: expect.any(String) }
    })
    // Ein bestätigtes Ziel ohne Schlüssel (design-studio/19) steht als `confirmed: true`; alte Dateien ohne bleiben gültig.
    const confirmed = [{ role: 'link', name: 'Berichte', tag: 'a', confirmed: true as const }]
    const accepted = patchNoteText(source, { targets: confirmed })
    expect('text' in accepted && accepted.text).toContain('confirmed: true')
    expect('text' in accepted && readNoteText(accepted.text)).toMatchObject({ note: { targets: confirmed } })
    expect(readNoteText(source)).toMatchObject({
      note: { targets: [expect.not.objectContaining({ confirmed: true })] }
    })
    const keyless = patchNoteText(source, { targets })
    expect(readNoteText('text' in keyless ? keyless.text : '')).toMatchObject({ note: { pageKeys: undefined } })
    expect(patchNoteText(source, { targets: [] })).toEqual({ reason: 'invalid-fields' })
  })

  it('ordnet einem Bereich nie Ziele zu', () => {
    const area = noteText({ ...fresh, targets: undefined, area: { x: 1, y: 2, width: 30, height: 40 } }) ?? ''
    expect(patchNoteText(area, { targets: [{ role: 'button', name: 'X' }] })).toEqual({ reason: 'invalid-fields' })
  })

  it('behält CRLF beim Ändern (core.autocrlf=true)', () => {
    const source = fixture('studio/notes/an-01m9j6fccr5vx1ywcy.md').replace(/\r?\n/g, '\r\n')
    expect(readNoteText(source)).toMatchObject({ kind: 'ok' })
    const patched = patchNoteText(source, { comment: 'Anders.' })
    const text = 'text' in patched ? patched.text : ''
    expect(text).toContain('\r\n')
    expect(text.replace(/\r\n/g, '')).not.toContain('\n')
  })

  it('schreibt nie eine ungültige Datei und nie eine neuere Fassung', () => {
    const source = fixture('studio/notes/an-01m9j631vryj1tbam6.md')
    expect(patchNoteText(source, { comment: 'x'.repeat(2001) })).toEqual({ reason: 'invalid-fields' })
    expect(patchNoteText(fixture('newer/an-01m9j9a1b2c3d4e5f6.md'), { comment: 'x' })).toEqual({
      reason: 'newer-version'
    })
    expect(patchNoteText(fixture('broken/an-01m9ja00000000000b.md'), { comment: 'x' })).toEqual({
      reason: 'invalid-fields'
    })
  })
})
