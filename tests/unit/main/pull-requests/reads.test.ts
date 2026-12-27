import { expect, it } from 'vitest'
import { createReads } from '@src/main/pull-requests/reads'

const open = () => new AbortController().signal
const untilEnd = (signal: AbortSignal) =>
  new Promise<string>((resolve) => signal.addEventListener('abort', () => resolve('abgebrochen')))

it('lässt Abrufe nebeneinander laufen und bricht nur den mit dem genannten Schlüssel ab', async () => {
  const reads = createReads()
  const ended: string[] = []
  const first = reads.run('details 1', open(), untilEnd).then(() => ended.push('1'))
  const second = reads.run('details 2', open(), untilEnd).then(() => ended.push('2'))
  reads.cancel('details 1')
  await first
  expect(ended).toEqual(['1'])
  reads.dispose()
  await second
  expect(ended).toEqual(['1', '2'])
})

it('endet mit dem Fenster', async () => {
  const window = new AbortController()
  const read = createReads().run('abgleich 1', window.signal, untilEnd)
  window.abort()
  expect(await read).toBe('abgebrochen')
})
