import { parseRecord } from '@src/shared/pull-request-record'
import { describe, expect, it, vi } from 'vitest'
import { Lexer } from 'yaml'

const fixtures = import.meta.glob<string>('@fixtures/pull-requests/fassung-*.md', {
  query: '?raw',
  import: 'default',
  eager: true
})
/** Der Text der Akte `name`; fehlt sie, scheitert der Test hier statt an einem leeren Text. */
function fixture(name: string): string {
  const text = Object.entries(fixtures).find(([path]) => path.endsWith(`/${name}.md`))?.[1]
  if (text === undefined) throw new Error(`Fixture fehlt: ${name}`)
  return text
}
const github2 = fixture('fassung-2-github')
const lokal2 = fixture('fassung-2-lokal')
const github3 = fixture('fassung-3-github')
const lokal3 = fixture('fassung-3-lokal')

describe('Akte eines Pull Requests aus dem Text (fixtures/pull-requests)', () => {
  it('liest Fassung 2 ohne GitHub und nimmt den Besitzer als Zuweisung', () => {
    const record = parseRecord(lokal2)
    expect(record?.item).toMatchObject({
      id: 'pr-feature-mahnung-1a2b3c4',
      title: 'Mahnung per E-Mail',
      stage: 'ideation',
      assignees: ['kim'],
      branch: 'feature/mahnung',
      platform: null,
      merged: false,
      description: '## Ziel\n\nLeser erfahren rechtzeitig vom Ende der Leihfrist.'
    })
    expect(record?.sections).toBe('## Kommentare')
  })

  it('nimmt in Fassung 2 mit GitHub die dort bestätigten Zuweisungen', () => {
    expect(parseRecord(github2)?.item).toMatchObject({
      stage: 'in-review',
      assignees: ['kim'],
      contributors: ['robin'],
      platform: { kind: 'github', number: 8, repository: 'beispiel/buecherei', head: 'def456', draft: false }
    })
  })

  it('liest Fassung 3 mit Tickets, Arbeitsstand und Abschnitten, aber nie den Worktree aus der Datei', () => {
    const record = parseRecord(lokal3)
    expect(record?.item).toMatchObject({
      stage: 'design',
      contextId: 'ausleihe',
      worktree: null,
      tickets: ['.scratch/ausleihe/issues/02-station.md', '.scratch/ausleihe/issues/03-beleg.md'],
      blockers: ['.scratch/ausleihe/issues/01-leihfrist.md', '#8'],
      updatedAt: Date.parse('2026-12-02T08:00:00.000Z')
    })
    expect(record?.sections).toContain('## Übergaben')
  })

  it('erkennt in Fassung 3 den Merge auf GitHub', () => {
    expect(parseRecord(github3)?.item).toMatchObject({ merged: true, closed: true, assignees: ['kim', 'robin'] })
  })

  it('nennt zu jedem Blocker Art, Grund und Datum', () => {
    expect(parseRecord(lokal3)?.blockers).toEqual([
      {
        ref: '.scratch/ausleihe/issues/01-leihfrist.md',
        kind: 'ticket',
        reason: 'Die Leihfrist fehlt noch',
        since: '2026-12-02T07:00:00.000Z'
      },
      { ref: '#8', kind: 'pr', reason: null, since: '2026-12-02T07:30:00.000Z' }
    ])
  })

  it('nennt den Anspruch samt ausstehender Übernahme', () => {
    expect(parseRecord(github3)?.claim).toEqual({ status: 'claimed', since: null, pending_assignees: ['alex'] })
    expect(parseRecord(lokal3)?.claim).toMatchObject({ status: 'claimed', since: '2026-12-01T09:00:00.000Z' })
  })

  it('verwirft wegen eines ungültigen Blockers oder Anspruchs nicht die Akte und lässt ihren Kopf unverändert', () => {
    const source = lokal3
      .replace('kind: "ticket"', 'kind: "wunsch"')
      .replace('status: "claimed"', 'status: "vielleicht"')
    const record = parseRecord(source)
    expect(record?.blockers[0]).toMatchObject({ kind: 'other', reason: 'Die Leihfrist fehlt noch' })
    expect(record?.claim).toBeNull()
    expect(record?.meta).toMatchObject({ blocked_by: [{ kind: 'wunsch' }, {}], claim: { status: 'vielleicht' } })
  })

  it('nennt Fehler im YAML und liest trotzdem, was sich lesen ließ', () => {
    expect(parseRecord(lokal3)?.faultyYaml).toBe(false)
    const conflict = '<<<<<<< HEAD\nbase: "main"\n=======\nbase: "next"\n>>>>>>> main\n'
    const record = parseRecord(lokal3.replace('base: "main"\n', conflict))
    expect(record).toMatchObject({ faultyYaml: true, item: { title: 'Rückgabe-Station', stage: 'design' } })
    expect(parseRecord(lokal3.replace('base: "main"\n', 'base: "main"\nbase: "next"\n'))?.faultyYaml).toBe(true)
  })

  // Was der Kopf kostet, soll er nicht zweimal kosten, wenn er Fehler hat.
  it.each([
    ['ohne Fehler', '', false],
    ['mit einem Fehler', 'x: [1\n', true],
    ['mit einem doppelten Schlüssel', 'base: "next"\n', true],
    ['mit einem zweiten Dokument', '--- \n', true]
  ])('liest das YAML im Kopf nur einmal: %s', (_, more, faulty) => {
    const lex = vi.spyOn(Lexer.prototype, 'lex')
    const record = parseRecord(lokal3.replace('base: "main"\n', `base: "main"\n${more}`))
    const reads = lex.mock.calls.length
    lex.mockRestore()
    expect(record?.faultyYaml).toBe(faulty)
    expect(reads).toBe(1)
  })

  it('schreibt zu einem Platzhalter im Kopf keine Warnung auf die Konsole', () => {
    const warning = vi.spyOn(process, 'emitWarning').mockImplementation(() => undefined)
    const record = parseRecord(lokal3.replace('base: "main"\n', 'base: "main"\nvorlage: {{path}}\n'))
    expect(record?.faultyYaml).toBe(false)
    expect(warning).not.toHaveBeenCalled()
    warning.mockRestore()
  })
})
