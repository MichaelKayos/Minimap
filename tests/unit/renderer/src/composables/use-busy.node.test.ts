import { describe, expect, it } from 'vitest'
import { createBusy } from '@src/renderer/src/composables/use-busy'

/** Ein Versprechen, das der Test von außen erfüllt oder verwirft. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

describe('createBusy: Riegel für wartende Abläufe (infrastructure/24)', () => {
  it('ist während des Ablaufs belegt und liefert danach dessen Wert', async () => {
    const gate = createBusy()
    const answer = deferred<number>()
    const running = gate.run(() => answer.promise)
    expect(gate.busy.value).toBe(true)
    answer.resolve(7)
    expect(await running).toBe(7)
    expect(gate.busy.value).toBe(false)
  })

  it('startet keinen zweiten Ablauf, solange einer läuft, auch keinen anderen am selben Riegel', async () => {
    const gate = createBusy()
    const answer = deferred<string>()
    const calls: string[] = []
    const first = gate.run(() => {
      calls.push('erster')
      return answer.promise
    })
    const second = await gate.run(async () => {
      calls.push('zweiter')
      return 'zweiter'
    })
    expect(second).toBeUndefined()
    answer.resolve('erster')
    await first
    expect(calls).toEqual(['erster'])
    expect(await gate.run(async () => 'danach')).toBe('danach')
  })

  it('gibt frei, wenn der Ablauf ein Ergebnis mit reason liefert', async () => {
    const gate = createBusy()
    expect(await gate.run(async () => ({ reason: 'failed' as const }))).toEqual({ reason: 'failed' })
    expect(gate.busy.value).toBe(false)
  })

  it('gibt frei, wenn der Ablauf wirft, und reicht die Ausnahme weiter', async () => {
    const gate = createBusy()
    const answer = deferred<void>()
    const running = gate.run(() => answer.promise)
    answer.reject(new Error('kaputt'))
    await expect(running).rejects.toThrow('kaputt')
    expect(gate.busy.value).toBe(false)
  })

  it('startet nicht, solange blocked zutrifft', async () => {
    let blocked = true
    const gate = createBusy(() => blocked)
    let ran = false
    const task = async () => {
      ran = true
      return true
    }
    expect(await gate.run(task)).toBeUndefined()
    expect(ran).toBe(false)
    expect(gate.busy.value).toBe(false)
    blocked = false
    expect(await gate.run(task)).toBe(true)
  })
})
