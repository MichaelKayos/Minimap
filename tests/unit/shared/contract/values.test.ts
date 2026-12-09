import * as v from 'valibot'
import { describe, expect, expectTypeOf, it } from 'vitest'
import type { NewSessionRequest } from '../../../../src/shared/new-session'
import type { TerminalScreen, TerminalSize } from '../../../../src/shared/terminal'
import { contract } from '../../../../src/shared/contract/index'
import type { OutputOf, ValueOf } from '../../../../src/shared/contract/define'
import { explorer } from '../../../../src/shared/contract/explorer'
import { newSession } from '../../../../src/shared/contract/new-session'
import { sessions } from '../../../../src/shared/contract/sessions'
import { terminal } from '../../../../src/shared/contract/terminal'
import {
  MAX_NAME,
  MAX_PROMPT,
  MAX_SHOWN_FOLDERS,
  MAX_TERMINAL_TEXT,
  size,
  terminalText
} from '../../../../src/shared/contract/values'

const accepts = (schema: v.GenericSchema, input: unknown): boolean => v.safeParse(schema, input).success

describe('Obergrenzen im Vertrag (A13)', () => {
  it('weist zu langen Text für ein Terminal ab', () => {
    const atLimit = 'x'.repeat(MAX_TERMINAL_TEXT)
    expect(accepts(terminal.write.input, { sessionId: 'a', data: atLimit })).toBe(true)
    expect(accepts(terminal.write.input, { sessionId: 'a', data: `${atLimit}x` })).toBe(false)
    expect(accepts(newSession.writeTerminal.input, { requestId: 1, data: `${atLimit}x` })).toBe(false)
  })

  it('weist zu lange erste Nachricht und zu lange Namen ab', () => {
    const request = { folder: '', name: '', prompt: '' }
    expect(
      accepts(newSession.start.input, { requestId: 1, request: { ...request, prompt: 'x'.repeat(MAX_PROMPT) } })
    ).toBe(true)
    expect(
      accepts(newSession.start.input, { requestId: 1, request: { ...request, prompt: 'x'.repeat(MAX_PROMPT + 1) } })
    ).toBe(false)
    expect(
      accepts(newSession.start.input, { requestId: 1, request: { ...request, name: 'x'.repeat(MAX_NAME + 1) } })
    ).toBe(false)
    expect(accepts(sessions.rename.input, { sessionId: 'a', name: 'x'.repeat(MAX_NAME + 1) })).toBe(false)
  })

  it('weist zu viele Ordner für den Explorer ab', () => {
    expect(
      accepts(
        explorer.showFolders.input,
        Array.from({ length: MAX_SHOWN_FOLDERS }, () => 'src')
      )
    ).toBe(true)
    expect(
      accepts(
        explorer.showFolders.input,
        Array.from({ length: MAX_SHOWN_FOLDERS + 1 }, () => 'src')
      )
    ).toBe(false)
  })

  it('weist riesige Terminals ab', () => {
    expect(accepts(terminal.resize.input, { sessionId: 'a', size: { cols: 1000, rows: 1000 } })).toBe(true)
    expect(accepts(terminal.resize.input, { sessionId: 'a', size: { cols: 1001, rows: 24 } })).toBe(false)
  })

  it('Typ und Schema weichen nicht ab', () => {
    expectTypeOf<v.InferOutput<typeof size>>().toEqualTypeOf<TerminalSize>()
    expectTypeOf<v.InferOutput<typeof terminalText>>().toEqualTypeOf<string>()
    expectTypeOf<
      NonNullable<v.InferOutput<typeof newSession.start.input>['request']>
    >().toEqualTypeOf<NewSessionRequest>()
    expectTypeOf<v.InferOutput<typeof terminal.sendScreen.input>['screen']>().toEqualTypeOf<TerminalScreen>()
    expectTypeOf<v.InferOutput<typeof terminal.resize.input>['size']>().toEqualTypeOf<TerminalSize>()
  })
})

/** Ausgabe oder Ereigniswert, wie er im Vertrag steht; `void` zählt nicht. */
type Shown<E> = [OutputOf<E>] extends [never] ? ValueOf<E> : OutputOf<E>
type IsVoid<T> = [void] extends [T] ? ([T] extends [void] ? true : false) : false

/** Die Einträge, deren Ausgabe oder Ereigniswert auf oberster Ebene `undefined` enthält. */
type WithUndefined = {
  [S in keyof typeof contract]: {
    [K in keyof (typeof contract)[S]]: IsVoid<Shown<(typeof contract)[S][K]>> extends true
      ? never
      : undefined extends Shown<(typeof contract)[S][K]>
        ? `${S}.${K & string}`
        : never
  }[keyof (typeof contract)[S]]
}[keyof typeof contract]

describe('Werte im Vertrag (A6)', () => {
  it('kein Ergebnis und kein Ereignis ist auf oberster Ebene `T | undefined`: JSON kennt es nicht, es heißt `null`', () => {
    expectTypeOf<WithUndefined>().toEqualTypeOf<never>()
    expectTypeOf<Shown<typeof contract.app.sidebarWidth>>().toEqualTypeOf<number | null>()
    expectTypeOf<Shown<typeof contract.git.branch>>().toEqualTypeOf<string | null>()
  })
})
