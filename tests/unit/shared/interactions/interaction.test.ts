// Kriterium 1: Valibot prüft die Eingabe von create_interaction mit begrenzten Antwortschemata.
import creates from '@fixtures/agent-driven-interactions/create-requests.json'
import { describe, expect, it } from 'vitest'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import { T0 } from './interactions.testutil'

describe('Eingabe von create_interaction (fixtures/agent-driven-interactions/create-requests.json)', () => {
  it.each(creates.valid.map((row) => [row.name, row] as const))('nimmt an: %s', (_name, row) => {
    const read = readCreateRequest(row.args)
    expect(read).toMatchObject({ ...row.expect, requestKey: row.args.requestKey, content: row.args.content })
  })

  it.each(creates.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(readCreateRequest(row.args)).toEqual({
      reason: row.reason,
      path: row.path,
      ...('rule' in row && { rule: row.rule })
    })
  })

  it('übernimmt ein Ablaufdatum als Zeitpunkt in ms, unabhängig von der Zeitzone', () => {
    const args = { requestKey: 'k1', content: { type: 'scope', subject: 'x' }, expiresAt: '2026-12-17T12:00:00+02:00' }
    expect(readCreateRequest(args)).toMatchObject({ expiresAt: T0, waitMs: 0 })
  })

  it('weist einen zu großen Inhalt mit limit_exceeded ab', () => {
    const args = { requestKey: 'k1', content: { type: 'scope', subject: 'x'.repeat(260_000) } }
    expect(readCreateRequest(args)).toEqual({ reason: 'limit_exceeded', path: '/content' })
  })
})
