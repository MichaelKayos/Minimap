/** Der Entwurf der Release Notes (releases/11): Gruppen, Reihenfolge, Sprache, Stand und die Änderung an der Datei. */
import { describe, expect, it } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import type { Release, ScopeEntry } from '@src/shared/releases/model'
import { fitsReleaseNotes, releaseNotesOf } from '@src/shared/releases/notes'
import { releaseNotesChange, releaseNotesDraft } from '@src/shared/releases/notes-draft'
import type { ReleaseBoard } from '@src/shared/releases/scope'
import { changedRelease } from '@src/shared/releases/write'
import { readRelease } from '@src/shared/releases/read'
import { feature } from '../../builders'
import { numbered, readFile, release, releaseFile } from '../../release-builders'

const words = de.workflow.releases.notes
const entry = (id: string): ScopeEntry => ({ kind: 'ticket', id })
const board: ReleaseBoard = {
  features: [feature({ id: 'updates' }), feature({ id: 'farm' })],
  tickets: [
    numbered('updates/01', { title: 'Updates suchen', status: 'resolved' }),
    numbered('updates/02', { title: 'Updates laden' }),
    numbered('updates/03', { title: 'Absturz beim Laden', type: 'bug', status: 'resolved' }),
    numbered('updates/04', { title: 'Updates verwerfen', status: 'wontfix' }),
    numbered('farm/01', { title: 'Zaun fehlt', type: 'bug', status: 'archived', archivedFrom: 'resolved' }),
    numbered('farm/02', { title: 'Felder', status: 'resolved' })
  ],
  epics: []
}
const scope = [entry('farm/02'), entry('farm/01'), { kind: 'feature', id: 'updates' } as const, entry('farm/02')]
const draft = (fields: Partial<Release>, language = words): string =>
  releaseNotesDraft(release(fields), board, language)

describe('releaseNotesDraft', () => {
  it('offen: nur erledigte Tickets, Fehler unter „Behoben“, je Gruppe in der Reihenfolge des Umfangs', () => {
    const text = draft({ scope, shipped: ['updates/02'] })
    expect(text).toBe('### Neu\n\n- Felder\n- Updates suchen\n\n### Behoben\n\n- Zaun fehlt\n- Absturz beim Laden')
    expect(fitsReleaseNotes(text)).toBe(true)
  })

  it('veröffentlicht: die Tickets aus `shipped`, auch ein wieder offenes; ein fehlendes hat keinen Titel', () => {
    const shipped = ['updates/03', 'updates/02', 'farm/99', 'updates/01']
    expect(draft({ status: 'released', scope, shipped })).toBe(
      '### Neu\n\n- Updates laden\n- Updates suchen\n\n### Behoben\n\n- Absturz beim Laden'
    )
  })

  it('englisch heißen die Gruppen „New“ und „Fixed“', () => {
    expect(draft({ scope: [entry('farm/01'), entry('farm/02')] }, en.workflow.releases.notes)).toBe(
      '### New\n\n- Felder\n\n### Fixed\n\n- Zaun fehlt'
    )
  })

  it('eine leere Gruppe fehlt', () => {
    expect(draft({ scope: [entry('farm/01')] })).toBe('### Behoben\n\n- Zaun fehlt')
    expect(draft({ scope: [entry('farm/02')] })).toBe('### Neu\n\n- Felder')
  })

  it('ohne erledigtes Ticket ist er leer', () => {
    expect(draft({ scope: [entry('updates/02'), entry('updates/04')] })).toBe('')
    expect(draft({ status: 'released', scope })).toBe('')
  })
})

describe('releaseNotesChange', () => {
  const HEAD = '---\nschema_version: 1\nversion: "0.1.0"\nstatus: "released"\nrelease_date: "2026-12-01"\n'
  const source = (notes: string): string =>
    `${HEAD}shipped:\n  - "farm/02"   # von Hand\n---\n\n# Hof\n\nZiel von Hand.\n\n${notes}## Danach\n\nBleibt.\n`

  it('ersetzt an einem veröffentlichten Release nur den Abschnitt; jedes andere Zeichen bleibt (D8)', () => {
    const before = source('## Release Notes\n\n- Alt\n\n')
    const file = { ...releaseFile(), read: readRelease('0.1.0.md', before) }
    const [change, ...more] = releaseNotesChange(file, board, words)
    expect(more).toEqual([])
    expect(change).toEqual({
      fileName: '0.1.0.md',
      hash: 'h-0.1.0.md',
      fields: {},
      releaseNotes: '### Neu\n\n- Felder'
    })
    const after = source('## Release Notes\n\n### Neu\n\n- Felder\n\n')
    expect(change && changedRelease(before, change)).toEqual({ text: after })
    // Danach steht der Entwurf schon da.
    expect(releaseNotesChange({ ...file, read: readRelease('0.1.0.md', after) }, board, words)).toEqual([])
  })

  it('schreibt nichts an einer ungültigen Datei und nichts, wenn der Entwurf leer ist', () => {
    expect(releaseNotesChange(readFile('0.1.0.md', 'version: "falsch"'), board, words)).toEqual([])
    expect(releaseNotesChange({ ...releaseFile({ scope }), hash: null }, board, words)).toEqual([])
    const byHand = releaseFile({ scope: [entry('updates/02')], body: '## Release Notes\n\nVon Hand\n' })
    expect(releaseNotesChange(byHand, board, words)).toEqual([])
  })
})

it('releaseNotesOf: der Text bis zur nächsten Überschrift der Ebene, auch mit CRLF; leer oder fehlend `undefined`', () => {
  expect(releaseNotesOf('# Hof\n\n## Release Notes\n\n### Neu\n\n- A\n\n## Danach\n\nB\n')).toBe('### Neu\n\n- A')
  expect(releaseNotesOf('## Release Notes\r\n\r\n- A\r\n- B\r\n')).toBe('- A\n- B')
  expect(releaseNotesOf('## Release Notes\n\n\n## Danach\n\nB\n')).toBeUndefined()
  expect(releaseNotesOf('# Hof\n\n```\n## Release Notes\n```\n')).toBeUndefined()
})
