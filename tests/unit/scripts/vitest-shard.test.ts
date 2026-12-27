import { afterEach, expect, it } from 'vitest'
import config from '../../../vitest.config'

// Die Teile der CI (testarchitektur/72) messen je nur einen Ausschnitt; die Schwellen prüft erst der Lauf, der sie
// zusammenführt.
const argv = process.argv

afterEach(() => {
  process.argv = argv
})

function thresholdsWith(args: string[]) {
  process.argv = [argv[0] ?? 'node', 'vitest', 'run', ...args]
  return config.test?.coverage?.thresholds
}

it.each([['--shard=1/3'], ['--shard', '2/3']])('prüft in einem Teil (%j) keine Coverage-Schwellen', (...args) => {
  expect(thresholdsWith(args)).toBeUndefined()
})

it.each([[[]], [['--coverage']], [['--merge-reports', '--coverage']]])(
  'prüft die Schwellen ohne Teil, auch beim Zusammenführen (%j)',
  (args) => {
    expect(thresholdsWith(args)).toMatchObject({ 'src/shared/**': { statements: 85, branches: 80 } })
  }
)
