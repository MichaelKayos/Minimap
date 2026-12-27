import { expect, it } from 'vitest'
import { oneAtATime } from '@src/renderer/src/phone/one-at-a-time'

/** Ein Laden, das erst mit `finish` endet. */
function slowLoad() {
  const open: (() => void)[] = []
  return {
    started: 0,
    load(): Promise<void> {
      this.started++
      return new Promise<void>((resolve) => open.push(resolve))
    },
    async finish(): Promise<void> {
      open.shift()!()
      await new Promise((resolve) => setTimeout(resolve))
    }
  }
}

it('lädt nie zugleich und nach mehreren Rufen genau noch einmal', async () => {
  const slow = slowLoad()
  let done = 0
  const refresh = oneAtATime(
    () => slow.load(),
    () => true
  )
  for (let call = 0; call < 3; call++) void refresh().then(() => done++)
  expect(slow.started).toBe(1)
  await slow.finish()
  expect([slow.started, done]).toEqual([2, 0])
  await slow.finish()
  expect([slow.started, done]).toEqual([2, 3])
  void refresh()
  expect(slow.started).toBe(3)
})

it('holt nichts nach, was niemand mehr braucht', async () => {
  const slow = slowLoad()
  const refresh = oneAtATime(
    () => slow.load(),
    () => false
  )
  void refresh()
  void refresh()
  await slow.finish()
  expect(slow.started).toBe(1)
})
