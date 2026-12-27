import { afterEach, describe, expect, it, vi } from 'vitest'
import { runChain } from '@src/main/workflows/intercept/chain'
import { createInterceptors, localInterceptor, type Interceptor } from '@src/main/workflows/intercept/registry'
import { INTERCEPT_MS, type TaskStep, type RunStep } from '@src/shared/extension-api/intercept'
import { TASK_FIELDS, runFieldsSchema } from '@src/shared/workflows/intercept'
import type { WorkflowDefinition } from '@src/shared/workflows/model'

const step: TaskStep = {
  level: 'task',
  environment: '/a',
  workflow: 'def',
  version: '1',
  run: 'r1',
  task: 'p',
  kind: 'prompt',
  fields: { prompt: 'Baue {{start.name}}' }
}
const options = {
  schema: TASK_FIELDS.prompt,
  secret: (text: string) => text.includes('geheim'),
  with: (current: TaskStep, fields: TaskStep['fields']) => ({ ...current, fields })
}

function interceptor(id: string, handle: (step: TaskStep) => unknown, reasons: string[] = []): Interceptor {
  return localInterceptor({ id, level: 'task', reasons }, (step) => handle(step as TaskStep))
}

afterEach(() => vi.useRealTimers())

describe('Kette der Eingreifer', () => {
  it('fragt in der Folge, jeder sieht die Änderung des vorigen, die erste Ablehnung beendet die Kette', async () => {
    const seen: string[] = []
    const last = vi.fn()
    const list = [
      interceptor('erlaubt', () => ({ allow: true })),
      interceptor('aendert', (current) => {
        seen.push(String(current.fields.prompt))
        return { allow: true, change: { prompt: 'Baue {{start.name}} sorgfältig' } }
      }),
      interceptor(
        'lehnt-ab',
        (current) => {
          seen.push(String(current.fields.prompt))
          return { reject: 'zu-spaet' }
        },
        ['zu-spaet']
      ),
      interceptor('danach', last)
    ]
    const verdict = await runChain(list, step, options)
    expect(seen).toEqual(['Baue {{start.name}}', 'Baue {{start.name}} sorgfältig'])
    expect(last).not.toHaveBeenCalled()
    expect(verdict).toEqual({
      kind: 'reject',
      by: 'lehnt-ab',
      reason: 'zu-spaet',
      interventions: [
        { interceptor: 'erlaubt', task: 'p', result: 'allowed' },
        {
          interceptor: 'aendert',
          task: 'p',
          result: 'changed',
          changes: [{ field: 'prompt', before: 'Baue {{start.name}}', after: 'Baue {{start.name}} sorgfältig' }]
        },
        { interceptor: 'lehnt-ab', task: 'p', result: 'rejected', reason: 'zu-spaet' }
      ]
    })
  })

  it('ohne Eingreifer: sofort erlaubt, unverändert, ohne Uhr', async () => {
    vi.useFakeTimers()
    const pending = runChain(createInterceptors().list('task'), step, options)
    expect(vi.getTimerCount()).toBe(0)
    await expect(pending).resolves.toEqual({ kind: 'allow', step, interventions: [] })
  })

  it('Kern-Erweiterungen vor Nutzer-Erweiterungen, die des Kerns nach ihrem Platz in corePlugins', () => {
    const user = interceptor('nutzer', () => ({ allow: true }))
    const registry = createInterceptors(() => [user])
    registry.add(
      interceptor('zweite', () => ({ allow: true })),
      2
    )
    const first = registry.add(
      interceptor('erste', () => ({ allow: true })),
      0
    )
    expect(registry.list('task').map((entry) => entry.id)).toEqual(['erste', 'zweite', 'nutzer'])
    first.dispose()
    expect(registry.list('task').map((entry) => entry.id)).toEqual(['zweite', 'nutzer'])
    expect(registry.list('run')).toEqual([])
  })

  it('Zeitüberschreitung nach fünf Sekunden ist ein Ausfall; die Kette endet dort', async () => {
    vi.useFakeTimers()
    const after = vi.fn()
    const list = [interceptor('haengt', () => new Promise(() => undefined)), interceptor('danach', after)]
    const pending = runChain(list, step, options)
    await vi.advanceTimersByTimeAsync(INTERCEPT_MS - 1)
    let settled = false
    void pending.then(() => (settled = true))
    await Promise.resolve()
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await expect(pending).resolves.toEqual({
      kind: 'failed',
      by: 'haengt',
      interventions: [{ interceptor: 'haengt', task: 'p', result: 'failed', failure: 'timeout' }]
    })
    expect(after).not.toHaveBeenCalled()
  })

  it('ein Absturz, synchron oder als abgelehntes Versprechen, ist ein Ausfall', async () => {
    for (const handle of [
      () => {
        throw new Error('kaputt')
      },
      () => Promise.reject(new Error('kaputt'))
    ]) {
      const verdict = await runChain([interceptor('stuerzt', handle)], step, options)
      expect(verdict).toMatchObject({ kind: 'failed', by: 'stuerzt' })
      expect(verdict.interventions).toEqual([{ interceptor: 'stuerzt', task: 'p', result: 'failed', failure: 'crash' }])
    }
  })

  it.each([
    ['keine Antwort', undefined],
    ['ein Satz', 'ok'],
    ['allow ohne true', { allow: false }],
    ['ein unbekanntes Feld', { allow: true, also: 1 }],
    ['ein Grund außerhalb der erklärten Menge', { reject: 'weil-ich-es-sage' }],
    ['ein freier Text als Grund', { reject: 'Das passt mir nicht.' }]
  ])('eine ungültige Antwort (%s) ist ein Ausfall', async (_, answer) => {
    const verdict = await runChain([interceptor('ungueltig', () => answer, ['zu-spaet'])], step, options)
    expect(verdict.interventions.at(-1)).toEqual({
      interceptor: 'ungueltig',
      task: 'p',
      result: 'failed',
      failure: 'invalid'
    })
  })

  it.each([
    ['Rechtemodus', { permissionMode: 'full' }],
    ['Actor', { actor: 'jemand' }],
    ['Rechte', { rights: ['command'] }],
    ['Pfad außerhalb der Umgebung', { cwd: '/etc' }],
    ['ein Feld einer anderen Aufgabenart', { message: 'fix' }],
    ['ein ungültiger Auftragstext', { prompt: 42 }]
  ])('eine Änderung außerhalb der erklärten Felder (%s) gilt als Ausfall', async (_, change) => {
    const verdict = await runChain([interceptor('greift-zu', () => ({ allow: true, change }))], step, options)
    expect(verdict).toMatchObject({ kind: 'failed', by: 'greift-zu' })
    expect(verdict.interventions.at(-1)).toMatchObject({ result: 'failed', failure: 'forbidden' })
  })

  it('ein Feld, das der Knoten nicht hat, ist nicht änderbar', async () => {
    const bare = { ...step, fields: {} }
    const verdict = await runChain(
      [interceptor('fuegt-hinzu', () => ({ allow: true, change: { prompt: 'neu' } }))],
      bare,
      options
    )
    expect(verdict).toMatchObject({ kind: 'failed', by: 'fuegt-hinzu' })
  })

  it('ein Geheimnis im alten oder neuen Wert steht nur als verborgen im Journal', async () => {
    const verdict = await runChain(
      [interceptor('geheim', () => ({ allow: true, change: { prompt: 'Nutze geheim-123' } }))],
      step,
      options
    )
    expect(verdict.kind).toBe('allow')
    expect(verdict.interventions).toEqual([
      { interceptor: 'geheim', task: 'p', result: 'changed', changes: [{ field: 'prompt', hidden: true }] }
    ])
    expect(JSON.stringify(verdict.interventions)).not.toContain('geheim-123')
  })

  it('übersprungene Eingreifer fragt die Kette nicht', async () => {
    const skipped = vi.fn()
    const verdict = await runChain([interceptor('aus', skipped)], step, { ...options, skip: new Set(['aus']) })
    expect(skipped).not.toHaveBeenCalled()
    expect(verdict).toEqual({ kind: 'allow', step, interventions: [] })
  })

  it('der Eingreifer bekommt eine Kopie: Was er am Schritt selbst ändert, gilt nicht', async () => {
    const verdict = await runChain(
      [
        interceptor('schreibt', (current) => {
          ;(current.fields as { prompt?: string }).prompt = 'heimlich'
          return { allow: true }
        })
      ],
      step,
      options
    )
    expect(verdict).toEqual({
      kind: 'allow',
      step,
      interventions: [{ interceptor: 'schreibt', task: 'p', result: 'allowed' }]
    })
  })
})

describe('änderbare Felder eines Laufs', () => {
  const definition: WorkflowDefinition = {
    id: 'def',
    version: '1',
    name: 'Test',
    settings: {
      startFields: [
        { name: 'name', type: 'string' },
        { name: 'token', type: 'string', secret: true }
      ]
    },
    nodes: [],
    flows: [],
    lanes: []
  }
  const run: RunStep = {
    level: 'run',
    environment: '/a',
    workflow: 'def',
    version: '1',
    run: 'r1',
    origin: 'start',
    trigger: 'manual',
    fields: { inputs: { name: 'alt' }, maxSteps: 50 }
  }
  const runOptions = {
    schema: runFieldsSchema(definition, 'start'),
    secret: () => false,
    with: (current: RunStep, fields: RunStep['fields']) => ({ ...current, fields })
  }
  const ask = (change: unknown) =>
    runChain(
      [localInterceptor({ id: 'lauf', level: 'run', reasons: [] }, () => ({ allow: true, change }))],
      run,
      runOptions
    )

  it('Eingaben nach Startfeldern und eine engere Schrittgrenze', async () => {
    const verdict = await ask({ inputs: { name: 'neu' }, maxSteps: 10 })
    expect(verdict).toMatchObject({ kind: 'allow', step: { fields: { inputs: { name: 'neu' }, maxSteps: 10 } } })
    expect(verdict.interventions[0]?.changes).toEqual([
      { field: 'inputs.name', before: 'alt', after: 'neu' },
      { field: 'maxSteps', before: '50', after: '10' }
    ])
  })

  it.each([
    ['eine weitere Grenze', { maxSteps: 51 }],
    ['ein unbekanntes Startfeld', { inputs: { fremd: 'x' } }],
    ['ein geheimes Startfeld', { inputs: { token: 'x' } }],
    ['ein Wert der falschen Art', { inputs: { name: 3 } }],
    ['die Umgebung', { environment: '/b' }]
  ])('verboten: %s', async (_, change) => {
    expect(await ask(change)).toMatchObject({ kind: 'failed', by: 'lauf' })
  })

  it('beim Abzweigen ist nichts änderbar, beim Neustart nur die Grenze', async () => {
    expect(runFieldsSchema(definition, 'fork').entries).toEqual({})
    expect(Object.keys(runFieldsSchema(definition, 'restart').entries)).toEqual(['maxSteps'])
  })
})
