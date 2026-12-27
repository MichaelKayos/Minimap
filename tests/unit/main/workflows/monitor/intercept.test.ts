import { describe, it, expect, vi } from 'vitest'
import { createInterceptors, localInterceptor } from '@src/main/workflows/intercept/registry'
import type { InterceptLevel } from '@src/shared/extension-api/intercept'
import { expectEvent } from '@tests/fakes/event-sink'
import { setup, value } from './intercept-harness'

function registry(level: InterceptLevel, ...handlers: [string, (step: unknown) => unknown, string[]?][]) {
  const interceptors = createInterceptors()
  handlers.forEach(([id, handler, reasons = []], rank) =>
    interceptors.add(localInterceptor({ id, level, reasons }, handler), rank)
  )
  return interceptors
}

describe('vor jeder Aufgabe', () => {
  it('ohne Eingreifer läuft alles wie vorher, ohne Eintrag im Journal', async () => {
    const { events, seen, start, run } = setup(createInterceptors())
    const runId = await start()
    await vi.waitFor(() => expect(events.names()).toContain('workflow.run-ended'))
    expect(seen).toEqual(['Baue {{start.name}}'])
    expect(run(runId)?.checkpoints.some((point) => point.interventions)).toBe(false)
  })

  it('erlauben, ändern: die Aufgabe läuft mit dem geänderten Auftrag; das Journal nennt Eingreifer und Werte', async () => {
    const interceptors = registry(
      'task',
      ['erlaubt', () => ({ allow: true })],
      ['aendert', () => ({ allow: true, change: { prompt: 'Baue {{start.name}} leise' } })]
    )
    const { events, seen, start, run } = setup(interceptors)
    const runId = await start()
    await vi.waitFor(() => expect(events.names()).toContain('workflow.run-ended'))
    expect(seen).toEqual(['Baue {{start.name}} leise'])
    const entries = run(runId)?.checkpoints.flatMap((point) => point.interventions ?? [])
    expect(entries).toEqual([
      { interceptor: 'erlaubt', task: 'p', result: 'allowed' },
      {
        interceptor: 'aendert',
        task: 'p',
        result: 'changed',
        changes: [{ field: 'prompt', before: 'Baue {{start.name}}', after: 'Baue {{start.name}} leise' }]
      }
    ])
    // Die Definition im Journal bleibt, wie sie freigegeben wurde.
    expect(run(runId)?.definition.nodes.find((node) => node.id === 'p')?.settings?.['prompt']).toBe(
      'Baue {{start.name}}'
    )
  })

  it('ablehnen: die Aufgabe läuft nicht, sie endet mit rejected samt Grund, task-started kommt nicht', async () => {
    const interceptors = registry('task', ['wache', () => ({ reject: 'gesperrt' }), ['gesperrt']])
    const { events, seen, start, last } = setup(interceptors)
    const runId = await start()
    await vi.waitFor(() => expect(events.names()).toContain('workflow.task-ended'))
    expect(seen).toEqual([])
    expect(events.names()).not.toContain('workflow.task-started')
    expectEvent(events, 'workflow.task-ended', {
      run: runId,
      task: 'p',
      outcome: 'rejected',
      by: 'wache',
      reason: 'gesperrt'
    })
    expect(last(runId)).toMatchObject({
      kind: 'blocked',
      blockedBy: 'rejected',
      interventions: [{ interceptor: 'wache', task: 'p', result: 'rejected', reason: 'gesperrt' }]
    })
  })

  it('Ausfall nach fünf Sekunden: der Lauf wartet auf „interceptor“; Wiederholen fragt neu, Überspringen steht im Journal', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let answers = 0
    const interceptors = registry(
      'task',
      ['haengt', () => new Promise(() => undefined)],
      ['zaehlt', () => (answers++, { allow: true })]
    )
    const { events, seen, monitor, start, last, run } = setup(interceptors)
    const runId = await start()
    await vi.advanceTimersByTimeAsync(5_000)
    await vi.waitFor(() => expect(last(runId)?.blockedBy).toBe('interceptor'))
    expectEvent(events, 'workflow.run-waiting', { environment: '/a', run: runId, for: 'interceptor' })
    expect(events.names()).not.toContain('workflow.task-ended')
    expect(last(runId)?.interventions).toEqual([
      { interceptor: 'haengt', task: 'p', result: 'failed', failure: 'timeout' }
    ])
    // Wiederholen: dieselbe Kette, wieder ausgefallen.
    value(await monitor.control({ kind: 'intercept', runId, sequence: last(runId)?.sequence ?? 0 }))
    await vi.advanceTimersByTimeAsync(5_000)
    await vi.waitFor(() => expect(run(runId)?.checkpoints.filter((p) => p.blockedBy === 'interceptor')).toHaveLength(2))
    // Überspringen: ohne den hängenden; der nächste fragt, die Aufgabe läuft.
    value(await monitor.control({ kind: 'intercept', runId, sequence: last(runId)?.sequence ?? 0, skip: 'haengt' }))
    await vi.waitFor(() => expect(events.names()).toContain('workflow.run-ended'))
    expect(seen).toEqual(['Baue {{start.name}}'])
    expect(answers).toBe(1)
    const entries = run(runId)?.checkpoints.flatMap((point) => point.interventions ?? [])
    expect(entries).toContainEqual({ interceptor: 'haengt', task: 'p', result: 'skipped' })
    expect(entries?.at(-1)).toEqual({ interceptor: 'zaehlt', task: 'p', result: 'allowed' })
  })

  it('ein abstürzender Eingreifer hält den Lauf an, ohne andere zu fragen', async () => {
    const after = vi.fn()
    const interceptors = registry(
      'task',
      [
        'stuerzt',
        () => {
          throw new Error('kaputt')
        }
      ],
      ['danach', after]
    )
    const { events, seen, start, last } = setup(interceptors)
    const runId = await start()
    await vi.waitFor(() => expect(last(runId)?.blockedBy).toBe('interceptor'))
    expect(seen).toEqual([])
    expect(after).not.toHaveBeenCalled()
    expectEvent(events, 'workflow.run-waiting', { environment: '/a', run: runId, for: 'interceptor' })
    expect(last(runId)?.interventions).toEqual([
      { interceptor: 'stuerzt', task: 'p', result: 'failed', failure: 'crash' }
    ])
  })

  it.each([
    ['Rechtemodus', { permissionMode: 'full' }],
    ['Actor', { actor: 'x' }],
    ['Pfad', { cwd: '/etc' }]
  ])('eine Änderung von %s gilt als Ausfall, die Aufgabe läuft nicht', async (_, change) => {
    const { seen, start, last } = setup(registry('task', ['greift', () => ({ allow: true, change })]))
    const runId = await start()
    await vi.waitFor(() => expect(last(runId)?.blockedBy).toBe('interceptor'))
    expect(seen).toEqual([])
    expect(last(runId)?.interventions).toEqual([
      { interceptor: 'greift', task: 'p', result: 'failed', failure: 'forbidden' }
    ])
  })
})

describe('vor dem Lauf', () => {
  it('ablehnen: der Lauf beginnt nicht; er meldet nur run-ended mit rejected, Eingreifer und Grund', async () => {
    const task = vi.fn()
    const interceptors = registry('run', ['wache', () => ({ reject: 'ausserhalb-der-zeit' }), ['ausserhalb-der-zeit']])
    interceptors.add(localInterceptor({ id: 'aufgabe', level: 'task', reasons: [] }, task), 9)
    const { events, seen, start, run } = setup(interceptors)
    const runId = await start()
    expect(events.events.map((event) => [event.name, event.payload])).toEqual([
      [
        'workflow.run-ended',
        { environment: '/a', run: runId, outcome: 'rejected', by: 'wache', reason: 'ausserhalb-der-zeit' }
      ]
    ])
    expect(seen).toEqual([])
    expect(task).not.toHaveBeenCalled()
    expect(run(runId)?.checkpoints).toMatchObject([
      { kind: 'intercepted', state: { status: 'rejected', tokens: [], pending: [] } }
    ])
  })

  it('ändern: Eingaben und eine engere Grenze gelten für den Lauf', async () => {
    const interceptors = registry('run', [
      'setzt',
      (step) => {
        expect(step).toMatchObject({
          level: 'run',
          origin: 'start',
          trigger: 'manual',
          fields: { inputs: { name: 'alt' } }
        })
        return { allow: true, change: { inputs: { name: 'neu' }, maxSteps: 20 } }
      }
    ])
    const { events, start, run } = setup(interceptors)
    const runId = await start()
    await vi.waitFor(() => expect(events.names()).toContain('workflow.run-ended'))
    const first = run(runId)?.checkpoints[0]
    expect(first?.kind).toBe('start')
    expect(first?.state.initial).toMatchObject({ 'start.name': 'neu' })
    expect(first?.state.limits.maxSteps).toBe(20)
    expect(first?.interventions?.[0]?.changes).toEqual([
      { field: 'inputs.name', before: 'alt', after: 'neu' },
      { field: 'maxSteps', before: '1000', after: '20' }
    ])
  })

  it('Ausfall: der Lauf wartet vor dem Beginn; Überspringen lässt ihn beginnen und meldet erst dann run-started', async () => {
    const interceptors = registry('run', [
      'stuerzt',
      () => {
        throw new Error('kaputt')
      }
    ])
    const { events, seen, monitor, start, run, last } = setup(interceptors)
    const runId = await start()
    expect(events.events.map((event) => [event.name, event.payload])).toEqual([
      ['workflow.run-waiting', { environment: '/a', run: runId, for: 'interceptor' }]
    ])
    expect(last(runId)).toMatchObject({ kind: 'intercepted', state: { status: 'blocked' } })
    // Wiederholen hält wieder an, ohne neues Ereignis.
    value(await monitor.control({ kind: 'intercept', runId, sequence: 1 }))
    expect(run(runId)?.checkpoints.map((point) => point.kind)).toEqual(['intercepted', 'intercepted'])
    expect(events.names()).toEqual(['workflow.run-waiting'])
    value(await monitor.control({ kind: 'intercept', runId, sequence: 2, skip: 'stuerzt' }))
    await vi.waitFor(() => expect(events.names()).toContain('workflow.run-ended'))
    expect(events.names().slice(0, 3)).toEqual([
      'workflow.run-waiting',
      'workflow.run-started',
      'workflow.task-started'
    ])
    expect(seen).toEqual(['Baue {{start.name}}'])
    expect(run(runId)?.checkpoints[2]).toMatchObject({
      kind: 'start',
      interventions: [{ interceptor: 'stuerzt', result: 'skipped' }]
    })
  })

  it('Neustart und Abzweigung fragen die Eingreifer vor dem Lauf, mit Herkunft und Ursprung', async () => {
    const steps: unknown[] = []
    let reject = false
    const interceptors = registry('run', [
      'wache',
      (step) => (steps.push(step), reject ? { reject: 'nein' } : { allow: true }),
      ['nein']
    ])
    const { events, monitor, start, run } = setup(interceptors)
    const runId = await start()
    await vi.waitFor(() => expect(events.names()).toContain('workflow.run-ended'))
    const sequence = run(runId)?.checkpoints.at(-1)?.sequence ?? 0
    reject = true
    const restarted = value(await monitor.control({ kind: 'restart', runId, sequence })).runId
    const forked = value(await monitor.control({ kind: 'fork', runId, sequence: 1 })).runId
    expect(steps.slice(1)).toMatchObject([
      { origin: 'restart', source: runId, run: restarted, fields: { maxSteps: 1000 } },
      { origin: 'fork', source: runId, run: forked, fields: {} }
    ])
    expect(run(restarted)?.checkpoints).toMatchObject([{ kind: 'intercepted', state: { status: 'rejected' } }])
    expect(run(forked)?.checkpoints).toMatchObject([{ kind: 'intercepted', state: { status: 'rejected' } }])
    expectEvent(events, 'workflow.run-ended', {
      environment: '/a',
      run: restarted,
      outcome: 'rejected',
      by: 'wache',
      reason: 'nein'
    })
    // Ein abgelehnter Neustart sperrt keinen weiteren.
    reject = false
    const again = value(await monitor.control({ kind: 'restart', runId, sequence })).runId
    await vi.waitFor(() => expect(run(again)?.checkpoints[0]?.kind).toBe('restart'))
  })
})
