import { expect, it } from 'vitest'
import { createSerially } from '@src/shared/util/serially'

it('lässt andere Schlüssel weiterlaufen und wartet beim selben Schlüssel auf den Vorgänger', async () => {
  const serially = createSerially()
  const order: string[] = []
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const first = serially('a', async () => {
    order.push('a1')
    await gate
    order.push('fertig')
  })
  const second = serially('a', async () => order.push('a2'))
  await serially('b', async () => order.push('b'))
  expect(order).toEqual(['a1', 'b'])
  release()
  await Promise.all([first, second])
  expect(order).toEqual(['a1', 'b', 'fertig', 'a2'])
})
