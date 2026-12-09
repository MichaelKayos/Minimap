import { describe, expect, it } from 'vitest'
import { moveRefusal } from '../../../../../../src/shared/workflow/board'
import { defaultConfig } from '../../../../../../src/shared/workflow/config'
import { columnInfo, keyboardMove } from '../../../../../../src/renderer/src/components/workflow/BoardRules'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const config = defaultConfig(titles, 'P', 'F', 'B')
const ids = config.columns.map(({ id }) => id)

describe('keyboardMove', () => {
  it('geht zur Nachbarspalte, nie in die geschlossene', () => {
    const refusal = (column: string) => moveRefusal({ status: 'ready-for-agent' }, column, config)
    expect(keyboardMove(ids, 'ready', 1, refusal)).toEqual({ target: 'build' })
    expect(keyboardMove(ids, 'ready', -1, refusal)).toEqual({ target: 'clarify' })
    expect(keyboardMove(ids, 'verify', 1, refusal)).toEqual({ refusal: 'column' })
    expect(keyboardMove(ids, 'inbox', -1, refusal)).toEqual({ refusal: 'edge' })
  })

  it('nennt „Erst triagieren“ für ein ungeklärtes Ticket: Es steht in der Spalte seines Status (workflow-board/44)', () => {
    const refusal = (column: string) => moveRefusal({ status: 'needs-triage' }, column, config)
    expect(keyboardMove(ids, 'inbox', 1, refusal)).toEqual({ refusal: 'triage' })
    const unclear = (column: string) => moveRefusal({ status: 'needs-info' }, column, config)
    expect(keyboardMove(ids, 'clarify', 1, unclear)).toEqual({ refusal: 'triage' })
    expect(keyboardMove(ids, 'clarify', -1, unclear)).toEqual({ refusal: 'triage' })
  })

  it('kennt eine unbekannte Ausgangsspalte nicht', () => {
    expect(keyboardMove(ids, '_archive', 1, () => undefined)).toEqual({ refusal: 'edge' })
  })
})

describe('columnInfo', () => {
  it('erklärt die Spalten der Vorgabe', () => {
    expect(columnInfo('inbox', config)).toEqual({
      statuses: ['needs-triage', 'wontfix'],
      fallback: true,
      closed: false,
      target: false,
      phases: ['triage']
    })
    expect(columnInfo('clarify', config).phases).toEqual(['clarify'])
    expect(columnInfo('ready', config).phases).toEqual(['build'])
    expect(columnInfo('build', config)).toMatchObject({ statuses: ['claimed'], target: true, phases: ['build'] })
    expect(columnInfo('verify', config).phases).toEqual(['human', 'review'])
    expect(columnInfo('closed', config)).toMatchObject({ closed: true, phases: [], statuses: [] })
  })
})
