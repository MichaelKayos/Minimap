import { describe, expect, it } from 'vitest'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import { CLOUD_PATHS, cloudCall } from '@src/shared/cli-calls/cloud'
import { composeCall } from '@src/shared/cli-calls/compose'
import { launchEnvironment } from '@src/shared/cli-calls/environment'
import type { CloudAction } from '@src/shared/sessions/cloud'

const prompt = 'Prüfe "zwei Wörter"\n--help'
const url = 'https://claude.ai/code/session_0123456789'
const cases: [CloudAction, string[]][] = [
  [
    { kind: 'codex-start', environment: 'env-1', branch: 'arbeit/123' },
    ['cloud', 'exec', '--env', 'env-1', '--branch', 'arbeit/123', '--', prompt]
  ],
  [{ kind: 'codex-status', task: 'task_123' }, ['cloud', 'status', 'task_123']],
  [{ kind: 'codex-diff', task: 'task_123' }, ['cloud', 'diff', 'task_123']],
  [{ kind: 'claude-start' }, ['--cloud', prompt]],
  [{ kind: 'claude-attach', url }, ['--cloud', url]]
]

describe('Feste Befehle für Cloud-Sitzungen', () => {
  it('bietet die Wege in den Einstellungen nicht zur Änderung an', () => {
    const ids = new Set(CLI_CALL_PATHS.map(({ id }) => id))
    for (const { id } of CLOUD_PATHS) expect(ids.has(id)).toBe(false)
  })

  it.each(cases)('übergibt nur die Argumente der Aktion %o und die Systemumgebung', (action, args) => {
    const { path, request } = cloudCall(prompt, action)
    const plan = composeCall(path, {}, request)
    if ('reason' in plan) throw new Error(plan.reason)
    expect(plan).toMatchObject({ provider: action.kind.split('-')[0], args, mode: 'terminal', stdin: '', env: {} })
    const source = {
      PATH: '/bin',
      HOME: '/home/user',
      ANTHROPIC_API_KEY: 'privat',
      openai_api_key: 'privat',
      MINIMAP_AGENT_TOKEN: 'privat',
      CLAUDE_CONFIG_DIR: 'anderes Konto',
      CODEX_HOME: 'anderes Konto'
    }
    const directory = plan.provider === 'claude' ? 'CLAUDE_CONFIG_DIR' : 'CODEX_HOME'
    expect(launchEnvironment(plan, source, false)).toEqual({
      PATH: '/bin',
      HOME: '/home/user',
      [directory]: source[directory]
    })
  })

  it('verweigert auch gespeicherte Abweichungen und Variablen aus dem Projekt', () => {
    const { path, request } = cloudCall(prompt, { kind: 'claude-start' })
    const locked = { reason: 'flag-locked' }
    expect(composeCall(path, { extra: ['--help'] }, request)).toEqual(locked)
    expect(composeCall(path, { env: [{ name: 'ANTHROPIC_API_KEY', value: 'privat' }] }, request)).toEqual(locked)
    expect(composeCall(path, {}, { ...request, worktree: { X: '1' } })).toEqual(locked)
  })
})
