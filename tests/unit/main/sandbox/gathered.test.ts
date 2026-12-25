import { expect, it, vi } from 'vitest'
import { gathered } from '@src/main/sandbox/gathered'

it('fragt für alle, die kurz nacheinander kommen, nur einmal', async () => {
  const run = vi.fn(async () => 'liste')
  const ask = gathered(run, 20)
  expect(await Promise.all([ask(), ask(), ask()])).toEqual(['liste', 'liste', 'liste'])
  expect(run).toHaveBeenCalledOnce()
})

it('gibt nie eine Antwort, die vor der Frage begann', async () => {
  const answers: ((value: number) => void)[] = []
  const run = vi.fn(() => new Promise<number>((resolve) => answers.push(resolve)))
  const ask = gathered(run, 0)
  const first = ask()
  await vi.waitFor(() => expect(run).toHaveBeenCalledOnce())
  const second = ask()
  answers[0]!(1)
  expect(await first).toBe(1)
  await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2))
  answers[1]!(2)
  expect(await second).toBe(2)
})

it('gibt einen Fehler an alle weiter und fragt danach neu', async () => {
  const run = vi.fn().mockRejectedValueOnce(new Error('kaputt')).mockResolvedValue(1)
  const ask = gathered(run, 0)
  const results = await Promise.allSettled([ask(), ask()])
  expect(results.map(({ status }) => status)).toEqual(['rejected', 'rejected'])
  expect(await ask()).toBe(1)
})
