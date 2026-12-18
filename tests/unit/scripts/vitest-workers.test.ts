import { availableParallelism } from 'node:os'
import { afterEach, expect, it, vi } from 'vitest'
import config from '../../../vitest.config'

afterEach(() => vi.unstubAllEnvs())

function configuredWorkers(value: string | undefined) {
  vi.stubEnv('MINIMAP_TEST_WORKERS', value)
  return config.test?.maxWorkers
}

it.each([1, 3])('übergibt %i als Worker-Limit an Vitest', (limit) => {
  expect(configuredWorkers(String(limit))).toBe(limit)
})

it('nimmt ohne gesetzte Variable lokal die Hälfte der Kerne (infrastructure/24)', () => {
  vi.stubEnv('CI', '')
  expect(configuredWorkers(undefined)).toBe(Math.max(1, Math.floor(availableParallelism() / 2)))
})

it('überlässt Vitest ohne gesetzte Variable in der CI die Wahl der Worker-Zahl', () => {
  vi.stubEnv('CI', 'true')
  expect(configuredWorkers(undefined)).toBeUndefined()
})

it.each(['', '0', '-1', '1.5', '25%', '2e1', 'abc', '9007199254740992'])(
  'weist ein ungültiges Worker-Limit (%j) zurück',
  (value) => {
    expect(() => configuredWorkers(value)).toThrow('MINIMAP_TEST_WORKERS muss eine positive ganze Zahl sein')
  }
)
