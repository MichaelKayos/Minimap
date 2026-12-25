import { expect, it, vi } from 'vitest'
import { createSlots } from '@src/main/adapters/azure-cli/slots'

const open = new AbortController().signal

it('lässt höchstens zwei Vorgänge zugleich laufen, die übrigen in ihrer Folge (azure-devops/02)', async () => {
  const slot = createSlots(2)
  const started: number[] = []
  const ends: (() => void)[] = []
  const work = [0, 1, 2, 3].map((index) =>
    slot(open, async () => {
      started.push(index)
      await new Promise<void>((resolve) => (ends[index] = resolve))
      return index
    })
  )
  await Promise.resolve()
  expect(started).toEqual([0, 1])
  ends[1]?.()
  await expect(work[1]).resolves.toBe(1)
  await Promise.resolve()
  expect(started).toEqual([0, 1, 2])
  ends[0]?.()
  await work[0]
  await Promise.resolve()
  ends[2]?.()
  ends[3]?.()
  expect(await Promise.all(work)).toEqual([0, 1, 2, 3])
})

it('gibt den Platz auch nach einem Fehler frei', async () => {
  const slot = createSlots(1)
  await expect(slot(open, () => Promise.reject(new Error('x')))).rejects.toThrow('x')
  await expect(slot(open, async () => 'weiter')).resolves.toBe('weiter')
})

it('wer beim Warten abbricht, endet gleich, läuft nie und nimmt niemandem den Platz', async () => {
  const slot = createSlots(1)
  let end!: () => void
  const first = slot(open, () => new Promise<void>((resolve) => (end = resolve)))
  const window = new AbortController()
  const never = vi.fn(async () => 'nie')
  const waiting = slot(window.signal, never)
  const after = slot(open, async () => 'danach')
  window.abort()
  // Der erste Vorgang läuft noch.
  await expect(waiting).resolves.toBeUndefined()
  await expect(slot(window.signal, never)).resolves.toBeUndefined()
  end()
  await first
  await expect(after).resolves.toBe('danach')
  await expect(slot(open, async () => 'frei')).resolves.toBe('frei')
  expect(never).not.toHaveBeenCalled()
})
