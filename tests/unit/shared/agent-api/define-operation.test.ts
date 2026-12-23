import { describe, expect, expectTypeOf, it } from 'vitest'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import {
  AGENT_API_REASONS,
  AGENT_API_VERSION,
  defineOperation,
  findOperation,
  REASON_EXIT_CODES,
  reasonClass,
  type OperationIdOf,
  type ReasonOf
} from '@src/shared/agent-api/define-operation'
import { ACCESS_REASONS } from '@src/shared/agent-api/access'
import { EXAMPLE_OPERATIONS, peek } from '@tests/support/agent-api-example'

describe('defineOperation (agenten-zugriff/14)', () => {
  it('nimmt eine Operation mit allen Angaben und gibt sie unverändert zurück', () => {
    expect(peek).toMatchObject({ id: 'demo.peek', access: 'see', effect: 'navigate', needsApp: false })
    expect(peek.reasons).toEqual(['no-window'])
    expect(findOperation(EXAMPLE_OPERATIONS, 'demo.peek')).toBe(peek)
    expect(findOperation(EXAMPLE_OPERATIONS, 'demo.nichts')).toBeUndefined()
  })

  it('jede Kennung im Katalog ist <bereich>.<verb>, klein geschrieben', () => {
    const operationId = /^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/
    for (const operation of [...AGENT_OPERATIONS, ...EXAMPLE_OPERATIONS]) expect(operation.id).toMatch(operationId)
    expect('View.Show').not.toMatch(operationId)
    expect('view.show.more').not.toMatch(operationId)
  })

  it('Typen: Kennungen und Gründe kommen aus dem Katalog', () => {
    expectTypeOf<OperationIdOf<typeof EXAMPLE_OPERATIONS>>().toEqualTypeOf<'demo.echo' | 'demo.peek'>()
    expectTypeOf<'no-window'>().toExtend<ReasonOf<typeof peek>>()
    expectTypeOf<'access-pending'>().toExtend<ReasonOf<typeof peek>>()
    // @ts-expect-error Ansicht, Sehen oder Steuern: „Aus“ verlangt keine Operation
    defineOperation({ ...peek, id: 'demo.off', access: 'off' })
  })

  it('der Katalog hat Anwendungsfall 1 (agenten-zugriff/08, 09), die Fassung Hauptnummer.Nebennummer', () => {
    expect(AGENT_OPERATIONS.map(({ id }) => id)).toEqual(['view.windows', 'view.show', 'view.capture'])
    expect(AGENT_API_VERSION).toMatch(/^\d+\.\d+$/)
  })

  it('jeder allgemeine Grund hat eine Klasse; Zugriff ist 3, Eingabe 2, App 5, Sonst 1', () => {
    expect(reasonClass('invalid-input')).toBe('input')
    expect(reasonClass('unknown-operation')).toBe('input')
    for (const reason of [...ACCESS_REASONS, 'no-caller']) expect(reasonClass(reason)).toBe('access')
    expect(reasonClass('no-window')).toBe('absent')
    expect(reasonClass('app-not-running')).toBe('app')
    expect(reasonClass('api-version-mismatch')).toBe('app')
    expect(reasonClass('reply-too-large')).toBe('other')
    expect(reasonClass('operation-failed')).toBe('other')
    expect(AGENT_API_REASONS.map((reason) => REASON_EXIT_CODES[reasonClass(reason)])).not.toContain(0)
  })

  it('revision-changed, ein Grund des Fachs, ist ein Konflikt mit Exitcode 6', () => {
    expect(reasonClass('revision-changed')).toBe('conflict')
    expect(REASON_EXIT_CODES.conflict).toBe(6)
    expect(new Set(Object.values(REASON_EXIT_CODES)).size).toBe(Object.keys(REASON_EXIT_CODES).length)
  })
})
