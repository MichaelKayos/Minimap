import { expect, it } from 'vitest'
import { parseCommand, commandConfig } from '@src/main/app/autopilot-command'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'

it('liest alle Schalter und übernimmt nur gesetzte Werte', () => {
  const command = parseCommand([
    'ordner',
    '--concurrency',
    '3',
    '--fetch',
    '5m',
    '--review-limit',
    '0',
    '--time-limit',
    '90m',
    '--effort',
    'high',
    '--model',
    'opus',
    '--profile',
    'approval',
    '--save',
    '--json',
    '--cleanup-merged'
  ])
  expect(command).toMatchObject({ folder: 'ordner', save: true, json: true })
  if ('reason' in command) throw Error()
  expect(commandConfig(command, { ...DEFAULT_AUTOPILOT, concurrency: 2, trigger: 'test' })).toMatchObject({
    concurrency: 3,
    fetchMinutes: 5,
    reviewLimit: 0,
    timeLimit: 90,
    cleanupMerged: true,
    effort: 'high',
    model: 'opus',
    profile: 'approval',
    trigger: 'test'
  })
})
it.each([
  '--incorrect',
  '--concurrency 0',
  '--concurrency 5',
  '--permission-mode bypassPermissions',
  '--profile full',
  '--fetch -1',
  '--review-limit 1.5',
  '--time-limit 0',
  '--effort XXX',
  '--model --json'
])('lehnt %s ab', (arg) => {
  expect(parseCommand(['ordner', ...arg.split(' ')])).toEqual({ reason: 'invalid' })
})

it('liest das alte Wort --permission-mode als Profil (cli-aufrufe Q45)', () => {
  const command = parseCommand(['ordner', '--permission-mode', 'plan'])
  if ('reason' in command) throw Error()
  expect(command.overrides).toEqual({ profile: 'read-only' })
})
