/** „Veröffentlichen …“ (releases/05): offene Tickets, Ziele und die Änderungen der Dateien in ihrer Folge. */
import { describe, expect, it } from 'vitest'
import type { ReleaseChange } from '@src/shared/releases/change'
import type { ScopeEntry } from '@src/shared/releases/model'
import { publishChanges, publishTargets, unfinishedTickets } from '@src/shared/releases/publish'
import { readRelease } from '@src/shared/releases/read'
import { ticketEntry, type ReleaseBoard } from '@src/shared/releases/scope'
import { changedRelease } from '@src/shared/releases/write'
import { feature } from '../../builders'
import { numbered, readFile, release, releaseFile } from '../../release-builders'

const epic: ScopeEntry = { kind: 'epic', id: 'launch' }
const farm: ScopeEntry = { kind: 'feature', id: 'farm' }
const entry = (id: string): ScopeEntry => ({ kind: 'ticket', id })

/** Epic „launch“ mit „updates“, dazu „farm“ und „wege“ ohne Epic. */
const board: ReleaseBoard = {
  features: [feature({ id: 'updates', epic: 'launch' }), feature({ id: 'farm' }), feature({ id: 'wege' })],
  tickets: [
    numbered('updates/01', { status: 'resolved' }),
    numbered('updates/02'),
    numbered('updates/03', { status: 'wontfix' }),
    numbered('farm/01', { status: 'archived', archivedFrom: 'resolved' }),
    numbered('farm/02', { status: 'needs-info' }),
    numbered('farm/03', { status: 'archived' }),
    numbered('wege/01', { status: 'resolved' }),
    numbered('wege/02')
  ],
  epics: [{ id: 'launch' }]
}
/** Epic, Feature und Ticket; „farm/02“ kommt zweimal. */
const scope = [epic, farm, entry('farm/02'), entry('wege/02')]
const one = releaseFile({ version: '0.1.0', scope })
const releaseDate = '2026-12-24'
const publication = (targets: Record<string, string | null> = {}) => ({
  fileName: '0.1.0.md',
  releaseDate,
  targets: new Map(Object.entries(targets))
})
const published = (hash = 'h-0.1.0.md'): ReleaseChange => ({
  fileName: '0.1.0.md',
  hash,
  fields: { status: 'released', releaseDate, shipped: ['updates/01', 'farm/01'] }
})

it('unfinishedTickets: jedes nicht erledigte Ticket einmal, verworfene nicht (D12)', () => {
  const ids = unfinishedTickets(release({ scope }), board).map((ticket) => ticketEntry(ticket).id)
  expect(ids).toEqual(['updates/02', 'farm/02', 'wege/02'])
})

it('publishTargets: nur andere offene Releases, die sich lesen lassen (D13)', () => {
  const files = [
    one,
    releaseFile({ version: '0.2.0' }),
    releaseFile({ version: '0.3.0', status: 'in-progress' }),
    releaseFile({ version: '0.4.0', status: 'cancelled' }),
    releaseFile({ version: '0.5.0', status: 'released' }),
    readFile('0.6.0.md', 'version: "falsch"'),
    { ...releaseFile({ version: '0.7.0' }), hash: null }
  ]
  expect(publishTargets(files, '0.1.0.md')).toEqual([
    { fileName: '0.2.0.md', version: '0.2.0' },
    { fileName: '0.3.0.md', version: '0.3.0' }
  ])
})

describe('publishChanges', () => {
  it('Umfang aus Epic, Feature und Ticket: erst die Ziele mit den neuen Einträgen, zuletzt das veröffentlichte', () => {
    // Das veröffentlichte Release steht in der Mitte der Dateien.
    const files = [
      releaseFile({ version: '0.0.9' }),
      one,
      releaseFile({ version: '0.2.0', scope: [entry('wege/01')] }),
      releaseFile({ version: '0.3.0' })
    ]
    const targets = { 'updates/02': '0.2.0.md', 'farm/02': '0.0.9.md', 'wege/02': '0.2.0.md' }
    expect(publishChanges(files, publication(targets), board)).toEqual([
      { fileName: '0.0.9.md', hash: 'h-0.0.9.md', fields: { scope: [entry('farm/02')] } },
      {
        fileName: '0.2.0.md',
        hash: 'h-0.2.0.md',
        fields: { scope: [entry('wege/01'), entry('updates/02'), entry('wege/02')] }
      },
      published()
    ])
  })

  it('weggelassen, ohne Wahl oder schon erledigt: nur das veröffentlichte Release ändert sich', () => {
    const files = [one, releaseFile({ version: '0.2.0' })]
    const targets = { 'updates/02': null, 'updates/01': '0.2.0.md' }
    expect(publishChanges(files, publication(targets), board)).toEqual([published()])
  })

  it.each([
    ['selbst', entry('updates/02')],
    ['über sein Feature', { kind: 'feature', id: 'updates' }],
    ['über sein Epic', epic]
  ] as [string, ScopeEntry][])(
    'steht ein Ticket schon %s im Ziel, kommt kein zweiter Eintrag (D10)',
    (_word, there) => {
      const files = [one, releaseFile({ version: '0.2.0', scope: [there] })]
      expect(publishChanges(files, publication({ 'updates/02': '0.2.0.md' }), board)).toEqual([published()])
      const both = publishChanges(files, publication({ 'updates/02': '0.2.0.md', 'wege/02': '0.2.0.md' }), board)
      expect(both[0]?.fields).toEqual({ scope: [there, entry('wege/02')] })
    }
  )

  it('tragen zwei offene Dateien dieselbe Nummer, entsteht ein Eintrag', () => {
    const twice = {
      ...board,
      tickets: [numbered('wege/02'), { ...numbered('wege/02'), path: numbered('wege/09').path }]
    }
    const files = [releaseFile({ scope: [{ kind: 'feature', id: 'wege' }] }), releaseFile({ version: '0.2.0' })]
    expect(publishChanges(files, publication({ 'wege/02': '0.2.0.md' }), twice)[0]?.fields).toEqual({
      scope: [entry('wege/02')]
    })
  })

  it('schreibt nichts, wenn das Release nicht mehr offen ist oder fehlt', () => {
    const closed = releaseFile({ version: '0.1.0', scope, status: 'cancelled' })
    expect(publishChanges([closed], publication(), board)).toEqual([])
    expect(publishChanges([], publication(), board)).toEqual([])
  })

  it('das Schreiben nimmt beide Änderungen an; der Umfang bleibt als Plan stehen (Festlegung 7)', () => {
    const heads = {
      '0.1.0.md': 'version: "0.1.0"\nrelease_date: ""\nstatus: "planned"\nscope:\n  - feature: "farm"',
      '0.2.0.md': 'version: "0.2.0"\nscope: []'
    }
    const files = Object.entries(heads).map(([name, head]) => readFile(name, head))
    const texts = publishChanges(files, publication({ 'farm/02': '0.2.0.md' }), board).map((change) => {
      const next = changedRelease(`---\n${heads[change.fileName as keyof typeof heads]}\n---\n`, change)
      if ('reason' in next) expect.fail(next.reason)
      return next.text
    })
    expect(texts[0]).toContain('scope:\n  - ticket: "farm/02"')
    expect(readRelease('0.1.0.md', texts[1])).toMatchObject({
      state: 'valid',
      release: { status: 'released', releaseDate, scope: [farm], shipped: ['farm/01'] }
    })
  })
})
