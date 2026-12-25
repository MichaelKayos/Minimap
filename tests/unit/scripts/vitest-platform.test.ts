import { afterEach, expect, it } from 'vitest'
import config from '../../../vitest.config'

// Die Dateien der Plattform-Suite (testarchitektur/103) gehören schon zu `node` und `node-io`. Stünde ihr Projekt immer in
// der Konfiguration, liefe jede von ihnen in `npm test` zweimal.
const argv = process.argv

afterEach(() => {
  process.argv = argv
})

function projectsWith(args: string[]): unknown[] {
  process.argv = [argv[0] ?? 'node', 'vitest', 'run', ...args]
  return (config.test?.projects ?? []).map((project) =>
    typeof project === 'object' && 'test' in project ? project.test?.name : project
  )
}

it.each([['--project=platform'], ['--project', 'platform']])('kennt mit %j das Projekt platform', (...args) => {
  expect(projectsWith(args)).toContain('platform')
})

it.each([[[]], [['--shard=1/2']], [['--project', 'node']]])('kennt es sonst nicht (%j)', (args) => {
  expect(projectsWith(args)).not.toContain('platform')
})
