/**
 * Die Erklärung der Operationen `ecs.*` im Katalog (studio-ecs/33, 35): Stufe nach der Wirkung, Fassung in Ein- und
 * Ausgabe, geschlossene Gründe und keine Umgebung in der Eingabe.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { reasonClass } from '@src/shared/agent-api/define-operation'
import { agentApiTools } from '@src/shared/agent-api/mcp-face'
import { ecsSimulate, markingExplain } from '@src/shared/studio/ecs-operations'

const ecs = AGENT_OPERATIONS.filter(({ id }) => id.startsWith('ecs.'))
const VALID: Readonly<Record<string, object>> = {
  'ecs.list': {},
  'ecs.inspect': { id: 'studio:model' },
  'ecs.edit': { expected: null, gap: 32 },
  'ecs.simulate': { top: 95, second: 64, keyed: true },
  'ecs.explain': { top: 95, second: 64, keyed: true },
  'ecs.replay': { record: '{}' }
}

describe('ecs.* im Katalog', () => {
  it('nennt je Operation Stufe, Wirkung und ob sie die App braucht', () => {
    expect(ecs.map(({ id, access, effect, needsApp }) => [id, access, effect, needsApp])).toEqual([
      ['ecs.list', 'view', 'read', false],
      ['ecs.inspect', 'see', 'read', true],
      ['ecs.edit', 'control', 'write', true],
      ['ecs.simulate', 'view', 'read', false],
      ['ecs.explain', 'view', 'read', false],
      ['ecs.replay', 'view', 'read', false]
    ])
  })

  // Die benannte Ausnahme (ADR 0047, Entscheidung 3): Interaktionsseiten rufen nur Läufe, die Minimap führt, ohne Stufe;
  // frei gibt sie das Einschalten je Ordner. E145 nimmt sie nur von A4 aus, nicht von der Stufe (A11).
  it('jede schreibende Operation des Katalogs verlangt „Steuern“, außer den Interaktionsseiten eigener Läufe', () => {
    const own = AGENT_OPERATIONS.filter(({ callers }) => callers === 'own-runs')
    for (const { id } of own) expect(id).toMatch(/^interactions\./)
    const writing = AGENT_OPERATIONS.filter((operation) => operation.effect === 'write' && !own.includes(operation))
    expect(writing.map(({ id }) => id)).toContain('ecs.edit')
    for (const { access, id } of writing) expect(access, id).toBe('control')
  })

  it.each(ecs)('$id nimmt nur Fassung 1 und keine Umgebung aus der Eingabe', ({ id, input }) => {
    const valid = VALID[id]
    expect(v.is(input, valid)).toBe(true)
    expect(v.is(input, { ...valid, version: 1 })).toBe(true)
    expect(v.is(input, { ...valid, version: 2 })).toBe(false)
    expect(v.is(input, { ...valid, environment: '/anders' })).toBe(false)
  })

  it('ecs.edit verlangt den erwarteten Stand; ein veralteter ist ein Konflikt', () => {
    const edit = ecs.find(({ id }) => id === 'ecs.edit')
    expect(v.is(edit!.input, { gap: 32 })).toBe(false)
    expect(Object.keys(edit!.reasons)).toContain('revision-changed')
    expect(reasonClass(AGENT_OPERATIONS, 'revision-changed')).toBe('conflict')
  })

  it('ecs.edit nennt die Grenze der Historie und empfiehlt ecs_simulate zum Ausprobieren', () => {
    const edit = ecs.find(({ id }) => id === 'ecs.edit')
    expect(edit!.description).toContain('model-full')
    expect(edit!.description).toContain('ecs_simulate')
  })

  it.each([ecsSimulate, markingExplain])('$id nennt die Grenzen, die nicht im Schema stehen (ECS-N4)', (entry) => {
    const description = ecs.find(({ id }) => id === entry.id)!.description
    expect(description).toContain('second must not be greater than top')
    expect(description).toContain('at most one decimal place')
    // Genau diese beiden Regeln gelten, obwohl das Schema die Werte annimmt.
    for (const [top, second, fits] of [
      [95.5, 95.5, true],
      [64, 95, false],
      [95.55, null, false],
      [95, 64.25, false]
    ] as const) {
      const input = { top, second, keyed: true }
      expect(v.is(entry.input, input)).toBe(true)
      expect('ok' in entry.call(input), `${top}, ${second}`).toBe(fits)
    }
  })

  it('als Werkzeug ist nur ecs_edit schreibend', () => {
    const tools = agentApiTools(ecs)
    expect(tools.filter(({ annotations }) => !annotations.readOnlyHint).map(({ name }) => name)).toEqual(['ecs_edit'])
  })
})
