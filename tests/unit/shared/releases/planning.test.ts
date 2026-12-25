/** Die Züge der Planungsfläche (releases/07): Ziele, Folgen, neuer Stand und die Dateien zum Schreiben. */
import { describe, expect, it } from 'vitest'
import type { ReleaseFile } from '@src/shared/releases/change'
import type { ScopeEntry } from '@src/shared/releases/model'
import {
  heldFiles,
  plannedFiles,
  planTargets,
  releaseChanges,
  settledMoves,
  withMove,
  type PlanMove
} from '@src/shared/releases/planning'
import type { ReleaseBoard } from '@src/shared/releases/scope'
import { changedRelease } from '@src/shared/releases/write'
import { feature } from '../../builders'
import { numbered, readFile, releaseFile } from '../../release-builders'

const epic: ScopeEntry = { kind: 'epic', id: 'launch' }
const farm: ScopeEntry = { kind: 'feature', id: 'farm' }
const ticket: ScopeEntry = { kind: 'ticket', id: 'farm/01' }

const board: ReleaseBoard = {
  features: [feature({ id: 'farm', epic: 'launch' })],
  tickets: [numbered('farm/01'), numbered('farm/02')],
  epics: [{ id: 'launch' }]
}

const [A, B, C] = ['0.1.0.md', '0.2.0.md', '0.3.0.md'] as const
/** A hat Epic und Feature, B das Ticket, C nichts. */
const files = [
  releaseFile({ version: '0.1.0', scope: [epic, farm] }),
  releaseFile({ version: '0.2.0', scope: [ticket] }),
  releaseFile({ version: '0.3.0' })
]
const unreadable = (fileName: string): ReleaseFile => ({
  ...readFile(fileName, ''),
  hash: null,
  read: { state: 'invalid', reason: 'unreadable' }
})
const step = (entry: ScopeEntry, from: string | null, to: string | null): PlanMove => ({ entry, from, to })
const after = (...steps: PlanMove[]): readonly PlanMove[] => steps.reduce<readonly PlanMove[]>(withMove, [])
const scopes = (all: readonly ReleaseFile[]): string[][] =>
  all.map(({ read }) => (read.state === 'invalid' ? [] : read.release.scope.map(({ kind, id }) => `${kind}:${id}`)))
const planned = (...steps: PlanMove[]): string[][] => scopes(plannedFiles(files, after(...steps)))

describe('withMove: Züge an einer Karte', () => {
  it.each([epic, farm, ticket])('plant aus dem Backlog ein: $kind', (entry) => {
    expect(planned(step(entry, null, C))[2]).toEqual([`${entry.kind}:${entry.id}`])
  })

  it('verschiebt: Der Eintrag steht danach nur im Ziel, am Ende', () => {
    const moves = after(step(farm, A, B))
    expect(moves).toHaveLength(1)
    expect(scopes(plannedFiles(files, moves))).toEqual([['epic:launch'], ['ticket:farm/01', 'feature:farm'], []])
  })

  it('plant auch in einem zweiten Release ein: Der Eintrag steht in beiden', () => {
    expect(planned(step(farm, null, C))).toEqual([
      ['epic:launch', 'feature:farm'],
      ['ticket:farm/01'],
      ['feature:farm']
    ])
  })

  it('nimmt aus dem Umfang heraus', () => {
    expect(planned(step(farm, A, null))[0]).toEqual(['epic:launch'])
  })

  it('fasst Folgen zusammen: weiterziehen bleibt ein Zug, zurückziehen keiner, auch an der alten Stelle', () => {
    expect(after(step(farm, A, B), step(farm, B, C))).toEqual([step(farm, A, C)])
    expect(after(step(farm, null, B), step(farm, B, C))).toEqual([step(farm, null, C)])
    expect(after(step(epic, A, B), step(epic, B, A))).toEqual([])
    expect(after(step(farm, null, C), step(farm, C, null))).toEqual([])
    expect(planned(step(epic, A, null), step(epic, null, A))[0]).toEqual(['epic:launch', 'feature:farm'])
  })

  it('macht aus Herausnehmen und Einplanen ein Verschieben, und lässt andere Karten in Ruhe', () => {
    expect(after(step(farm, A, null), step(ticket, B, null), step(farm, null, C))).toEqual([
      step(farm, A, C),
      step(ticket, B, null)
    ])
  })
})

describe('planTargets: wer eine Karte nimmt', () => {
  const names = (all: readonly ReleaseFile[], entry: ScopeEntry): string[] =>
    planTargets(all, entry, board).map(({ fileName }) => fileName)

  it('nimmt keinen Eintrag doppelt, auch keinen erst geplanten', () => {
    expect(names(files, farm)).toEqual([B, C])
    expect(names(plannedFiles(files, after(step(farm, null, C))), farm)).toEqual([B])
  })

  it('veröffentlichte, abgesagte und ungültige Releases sind kein Ziel, teilweise ungültige schon', () => {
    const all = [
      releaseFile({ version: '0.1.0', status: 'released', releaseDate: '2026-12-01' }),
      releaseFile({ version: '0.2.0', status: 'cancelled' }),
      readFile(C, 'version: "0.3'),
      readFile('0.4.0.md', 'schema_version: 1\nversion: "0.4.0"\nstatus: in-progress\nplanned_release_date: bald')
    ]
    expect(names(all, farm)).toEqual(['0.4.0.md'])
  })

  it('ohne Ziel auf dem Board oder ohne gültige Kennung geht es in kein Release', () => {
    expect(names(files, { kind: 'feature', id: 'weg' })).toEqual([])
    const short = { ...board, tickets: [numbered('farm/1')] }
    expect(planTargets(files, { kind: 'ticket', id: 'farm/1' }, short)).toEqual([])
  })
})

describe('settledMoves: die Züge gegen einen neuen Stand (D8)', () => {
  const now = (a: ScopeEntry[], b: ScopeEntry[], fields = {}): ReleaseFile[] => [
    releaseFile({ version: '0.1.0', scope: a }),
    releaseFile({ version: '0.2.0', scope: b, ...fields })
  ]
  const move = step(farm, A, B)

  it('behält, was noch gilt', () => {
    expect(settledMoves([move], now([ticket, farm], [epic]), board)).toEqual([move])
  })

  it('lässt weg, was der Stand schon enthält; vom Verschieben bleibt sonst das Herausnehmen', () => {
    expect(settledMoves([step(farm, null, B)], now([], [farm]), board)).toEqual([])
    expect(settledMoves([step(farm, A, null)], now([], []), board)).toEqual([])
    expect(settledMoves([move], now([], [farm]), board)).toEqual([])
    expect(settledMoves([move], now([farm], [farm]), board)).toEqual([step(farm, A, null)])
  })

  it('lässt weg, wessen Karte es nicht mehr gibt: im alten Release oder auf dem Board', () => {
    expect(settledMoves([move], now([], []), board)).toEqual([])
    const without = { ...board, features: [] }
    expect(settledMoves([move, step(farm, null, B)], now([farm], []), without)).toEqual([])
  })

  it('nimmt eine Karte „nicht gefunden“ weiter heraus', () => {
    const gone: ScopeEntry = { kind: 'ticket', id: 'farm/99' }
    expect(settledMoves([step(gone, A, null)], now([gone], []), board)).toEqual([step(gone, A, null)])
  })

  it('lässt weg, wessen Release veröffentlicht oder weg ist; die Karte bleibt im alten', () => {
    expect(settledMoves([move], now([farm], [], { status: 'released' }), board)).toEqual([])
    expect(settledMoves([move], now([farm], []).slice(0, 1), board)).toEqual([])
  })

  it('behält einen Zug an einem abgesagten Release, das sich wieder planen lässt (D13)', () => {
    expect(settledMoves([move], now([farm], [], { status: 'cancelled' }), board)).toEqual([move])
    const out = step(farm, B, null)
    expect(settledMoves([out], now([], [farm], { status: 'cancelled' }), board)).toEqual([out])
  })

  it.each([
    ['ungültig', readFile(B, 'version: "0.2')],
    ['nicht lesbar', unreadable(B)]
  ])('behält einen Zug, dessen eine Datei gerade %s ist', (_word, broken) => {
    const [a] = now([farm], [])
    expect(settledMoves([move], [a!, broken], board)).toEqual([move])
    expect(settledMoves([step(farm, B, A)], [a!, broken], board)).toEqual([step(farm, B, A)])
  })
})

describe('heldFiles: was das Speichern aufhält', () => {
  it('nennt ungültige und abgesagte Dateien, die ein Zug berührt, sonst keine', () => {
    const [broken, cancelled] = [readFile(B, 'version: "0.2'), releaseFile({ version: '0.3.0', status: 'cancelled' })]
    const all = [files[0]!, broken, cancelled]
    expect(heldFiles(all, [step(farm, A, B)])).toEqual([broken])
    expect(heldFiles(all, [step(farm, A, C)])).toEqual([cancelled])
    expect(heldFiles(all, [step(farm, A, null)])).toEqual([])
  })
})

describe('releaseChanges: was zu schreiben ist', () => {
  it('nennt je betroffener Datei den ganzen neuen Umfang und den gelesenen Stand', () => {
    expect(releaseChanges(files, after(step(ticket, null, A)))).toEqual([
      { fileName: A, hash: `h-${A}`, fields: { scope: [epic, farm, ticket] } }
    ])
    expect(releaseChanges(files, [])).toEqual([])
  })

  it('lässt einen Zug ganz aus, solange sich eine seiner Dateien nicht schreiben lässt', () => {
    const all = [files[0]!, unreadable(B), files[2]!]
    const moves = [step(farm, A, B), step(ticket, null, C)]
    expect(releaseChanges(all, moves)).toEqual([{ fileName: C, hash: `h-${C}`, fields: { scope: [ticket] } }])
  })

  it('schreibt erst, was aufnimmt, zuletzt, was nur abgibt (Festlegung 8)', () => {
    const moves = after(step(farm, A, B), step(ticket, B, C))
    expect(releaseChanges(files, moves).map(({ fileName }) => fileName)).toEqual([C, B, A])
  })

  it('schreibt einen teilweise ungültigen Umfang ohne den ungültigen Eintrag; der Diff zeigt das', () => {
    const head = 'schema_version: 1\nversion: "0.1.0"\nstatus: planned\nscope:\n  - unbekannt: x\n  - epic: launch'
    const file = readFile(A, head)
    const [change] = releaseChanges([file], after(step(farm, null, A)))
    const written = change && changedRelease(`---\n${head}\n---\n`, change)
    expect(written).toHaveProperty('text', expect.stringContaining('  - epic: launch\n  - feature: "farm"\n'))
    expect(written).toHaveProperty('text', expect.not.stringContaining('unbekannt'))
  })
})
