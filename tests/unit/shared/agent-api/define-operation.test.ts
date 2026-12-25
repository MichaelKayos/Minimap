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
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { ACCESS_REASONS } from '@src/shared/agent-api/access'
import { EXAMPLE_OPERATIONS, peek } from '@tests/support/agent-api-example'

describe('defineOperation (agenten-zugriff/14)', () => {
  it('nimmt eine Operation mit allen Angaben und gibt sie unverändert zurück', () => {
    expect(peek).toMatchObject({ id: 'demo.peek', access: 'see', effect: 'navigate', needsApp: false })
    expect(peek.reasons).toEqual({ 'no-window': 'absent' })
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

  it('der Kern hat Anwendungsfall 1, 2, das ECS (studio-ecs/33, 35) und die Autopiloten (workflows/78), die Fassung Hauptnummer.Nebennummer', () => {
    // Bewusst wörtlich: Eine neue Operation fällt hier auf, auch eine, die einschaltet oder Rechte erweitert.
    expect(KERNEL_OPERATIONS.map(({ id }) => id)).toEqual([
      'view.windows',
      'view.show',
      'view.capture',
      'open.view',
      'open.file',
      'open.session',
      'open.ticket',
      'go.back',
      'view.highlight',
      'ecs.list',
      'ecs.inspect',
      'ecs.edit',
      'ecs.simulate',
      'ecs.explain',
      'ecs.replay',
      'autopilots.events',
      'autopilots.list',
      'autopilots.propose',
      'autopilots.withdraw'
    ])
    expect(AGENT_API_VERSION).toMatch(/^\d+\.\d+$/)
  })

  it('jeder allgemeine Grund hat eine Klasse; Zugriff ist 3, Eingabe 2, App 5, Sonst 1', () => {
    expect(reasonClass(AGENT_OPERATIONS, 'invalid-input')).toBe('input')
    expect(reasonClass(AGENT_OPERATIONS, 'unknown-operation')).toBe('input')
    for (const reason of [...ACCESS_REASONS, 'no-caller']) expect(reasonClass(AGENT_OPERATIONS, reason)).toBe('access')
    expect(reasonClass(AGENT_OPERATIONS, 'no-window')).toBe('absent')
    expect(reasonClass(AGENT_OPERATIONS, 'app-not-running')).toBe('app')
    expect(reasonClass(AGENT_OPERATIONS, 'api-version-mismatch')).toBe('app')
    expect(reasonClass(AGENT_OPERATIONS, 'extension-off')).toBe('app')
    expect(reasonClass(AGENT_OPERATIONS, 'reply-too-large')).toBe('other')
    expect(reasonClass(AGENT_OPERATIONS, 'operation-failed')).toBe('other')
    expect(AGENT_API_REASONS.map((reason) => REASON_EXIT_CODES[reasonClass(AGENT_OPERATIONS, reason)])).not.toContain(0)
  })

  it('revision-changed, ein Grund des Fachs, ist ein Konflikt mit Exitcode 6', () => {
    expect(reasonClass(AGENT_OPERATIONS, 'revision-changed')).toBe('conflict')
    expect(REASON_EXIT_CODES.conflict).toBe(6)
    expect(new Set(Object.values(REASON_EXIT_CODES)).size).toBe(Object.keys(REASON_EXIT_CODES).length)
  })
})
