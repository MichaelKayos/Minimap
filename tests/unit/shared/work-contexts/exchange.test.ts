import { describe, expect, it } from 'vitest'
import { textDigest } from '@src/shared/work-contexts/base-context'
import { admitForExport, baseState, type ExchangeRecord } from '@src/shared/work-contexts/exchange'

const id = (n: number) => `0d6e2a4e-1d3b-4c5a-8e9f-0a1b2c3d4e5${n}`
const checkoutId = id(9)

describe('Auswahl für den Export (Ticket 67)', () => {
  const entries = [
    { id: id(1), section: 'goal', text: 'Ziel' },
    { id: id(2), section: 'notes', text: 'Geheimnis' },
    { id: id(3), section: 'decisions', text: 'Interna' },
    { id: id(4), section: 'goal', text: '   ' }
  ]
  const state = {
    sections: [
      { section: 'goal', role: 'read' as const, confirm: false, export: true },
      { section: 'decisions', role: 'edit' as const, confirm: false, export: false }
    ],
    grants: []
  }

  it('nimmt nur Abschnitte mit Exportfreigabe auf; Ausblenden filtert nicht', () => {
    const layouts = [{ section: 'goal', kind: 'goal' as const, hidden: true, base: false }]
    const admitted = admitForExport(entries, layouts, state, 1)
    expect(admitted.sections).toEqual([{ section: 'goal', kind: 'goal', entries: [{ id: id(1), text: 'Ziel' }] }])
    expect(admitted.withheld).toEqual([
      { section: 'notes', cause: 'private' },
      { section: 'decisions', cause: 'not-exported' }
    ])
    expect(JSON.stringify(admitted.withheld)).not.toMatch(/Geheimnis|Interna/)
  })
})

describe('Schutz der Datei und ungewisser Ausgang (Ticket 67)', () => {
  const file = { text: 'neu\n', version: 'v2' }
  const fields = { revision: 2, sections: ['goal'], derivations: [], digest: textDigest('neu\n') }
  const record = (patch: Partial<ExchangeRecord>): ExchangeRecord => ({ checkoutId, updated: 0, ...patch })

  it('ersetzt nur eine fehlende oder die zuletzt bestätigte Datei', () => {
    expect(baseState(undefined, undefined)).toEqual({ kind: 'ready' })
    expect(baseState(undefined, file)).toEqual({ kind: 'protected', cause: 'foreign' })
    expect(baseState(record({ base: { ...fields, version: 'v2' } }), file)).toEqual({ kind: 'ready' })
    const older = { ...fields, digest: textDigest('alt\n'), version: 'v1' }
    expect(baseState(record({ base: older }), file)).toEqual({
      kind: 'protected',
      cause: 'changed'
    })
    // Ticket 68: gleicher Text unter neuer Version (etwa nach einem Checkout) ist kein fremder Stand.
    const same = { ...fields, version: 'v1' }
    expect(baseState(record({ base: same }), file)).toEqual({ kind: 'ready' })
  })

  it('gleicht einen offenen Versuch vor jeder Wiederholung an der Datei ab', () => {
    const pending = { ...fields, previous: 'v1' }
    expect(baseState(record({ pending }), file)).toEqual({ kind: 'ready', settle: 'promote' })
    expect(baseState(record({ pending }), { text: 'alt\n', version: 'v1' })).toEqual({ kind: 'ready', settle: 'drop' })
    expect(baseState(record({ pending: { ...pending, previous: 'absent' } }), undefined)).toEqual({
      kind: 'ready',
      settle: 'drop'
    })
    expect(baseState(record({ pending }), { text: 'anders\n', version: 'v3' })).toEqual({
      kind: 'protected',
      cause: 'uncertain'
    })
  })
})
