import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { schemaOf } from '../../../../src/shared/contract/define'

interface Exit {
  code: number
  signal?: number
}

describe('schemaOf (technik/172)', () => {
  it('nimmt ein Schema, das genau den Typ beschreibt', () => {
    const exit = schemaOf<Exit>()(v.object({ code: v.number(), signal: v.exactOptional(v.number()) }))
    expect(v.parse(exit, { code: 1 })).toEqual({ code: 1 })
  })

  it('weist ein abweichendes Schema beim Übersetzen ab und nennt das Feld', () => {
    // Die Meldung des Übersetzers nennt `Mismatched<"signal">`: Das Feld fehlt im Schema.
    // @ts-expect-error `signal` fehlt.
    schemaOf<Exit>()(v.object({ code: v.number() }))
    const outer = v.object({ outer: v.object({ code: v.string(), signal: v.exactOptional(v.number()) }) })
    // @ts-expect-error `code` hat den falschen Typ; die Meldung nennt `"outer.code"`.
    schemaOf<{ outer: Exit }>()(outer)
    expect(true).toBe(true)
  })
})
