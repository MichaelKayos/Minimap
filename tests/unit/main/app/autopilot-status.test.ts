import { realpathSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { folderKey } from '@src/shared/path-containment'
import { autopilotCommand } from '@src/main/app/autopilot-cli'
import { autopilotLocks } from '@src/main/adapters/app-data/autopilot-locks'
import { fakeShell, parts, run, useComposeFolder } from './compose-fakes'
useComposeFolder()
it('liest Status und Verlauf ohne laufende App und ohne Claude-Prüfung', async () => {
  const root = realpathSync.native(run.folder)
  const key = folderKey(root, 'posix')
  const line: string[] = []
  const status = () =>
    autopilotCommand({ ...parts(), autopilotLocks }, fakeShell().shell, ['status', root, '--json'], (text) =>
      line.push(text)
    )
  expect(await status()).toBe(0)
  expect(JSON.parse(line[0]!)).toMatchObject({ version: 1, locked: false, config: { on: false }, runs: [] })
  const file = join(root, 'autopilot-runs.json')
  writeFileSync(file, '{')
  expect(await status()).toBe(0)
  expect(JSON.parse(line[1]!)).toMatchObject({ runs: [] })
  const fixture: unknown = JSON.parse(readFileSync('fixtures/autopilot/cli-runs.json', 'utf8'))
  writeFileSync(file, JSON.stringify({ [key]: fixture }))
  writeFileSync(join(root, 'autopilot.json'), JSON.stringify({ [key]: { config: { concurrency: 3 } } }))
  expect(await status()).toBe(0)
  expect(
    await autopilotCommand({ ...parts(), autopilotLocks }, fakeShell().shell, ['status', root], (text) =>
      line.push(text)
    )
  ).toBe(0)
  expect(line[3]).toContain('--concurrency 3')
  expect(line[3]).toContain('--time-limit 120m')
  expect(line[3]).toContain('one')
  expect(JSON.parse(line[2]!)).toMatchObject({
    config: { concurrency: 3 },
    runs: [{ ticket: 'one', result: 'running' }]
  })
})
