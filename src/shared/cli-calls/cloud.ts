/**
 * Terminalbefehle für die Webapps. Beide Anbieter lesen die eigene CLI-Anmeldung. Nur die Systemvariablen
 * des Terminals gehen mit, keine API-Schlüssel, Zugangsdaten des lokalen Servers oder Variablen des Worktrees.
 */
import type { CloudAction } from '../sessions/cloud'
import { inherit } from './codex'
import type { CallEntry, CallPath, PerCall } from './types'

const environment = (config: 'CLAUDE_CONFIG_DIR' | 'CODEX_HOME') =>
  inherit({
    value: [
      config,
      'PATH',
      'HOME',
      'USERPROFILE',
      'SystemRoot',
      'WINDIR',
      'COMSPEC',
      'PATHEXT',
      'APPDATA',
      'LOCALAPPDATA',
      'TEMP',
      'TMP',
      'TMPDIR',
      'LANG',
      'LC_ALL',
      'TERM',
      'COLORTERM',
      'XDG_CONFIG_HOME',
      'XDG_RUNTIME_DIR'
    ]
  })

const command = (verb: string): CallEntry => ({
  id: 'command',
  kind: 'argument',
  role: 'protocol',
  name: verb,
  label: 'command',
  default: { value: ['cloud', verb] }
})

const input = (flag?: string): CallEntry => ({
  id: 'prompt',
  kind: flag ? 'flag' : 'argument',
  role: 'protocol',
  name: flag ?? 'task',
  label: 'prompt',
  default: 'absent',
  takes: 'input',
  secret: true
})

const option = (id: string, label: CallEntry['label']): CallEntry => ({
  id,
  kind: 'flag',
  name: '--' + id,
  role: 'call',
  default: 'absent',
  label
})

const terminal = { mode: 'terminal', input: 'argument', knows: 'app', calls: 'single' } as const

/** Diese Wege sind fest. Sie stehen deshalb außerhalb der Liste der einstellbaren Aufrufe. */
export const CLOUD_PATHS: readonly CallPath[] = [
  {
    ...terminal,
    id: 'codex.cloud-start',
    provider: 'codex',
    entries: [
      environment('CODEX_HOME'),
      command('exec'),
      option('env', 'name'),
      option('branch', 'worktree-branch'),
      input('--')
    ]
  },
  ...['status', 'diff'].map((verb): CallPath => ({
    ...terminal,
    id: 'codex.cloud-' + verb,
    provider: 'codex',
    entries: [environment('CODEX_HOME'), command(verb), input()]
  })),
  { ...terminal, id: 'claude.cloud', provider: 'claude', entries: [environment('CLAUDE_CONFIG_DIR'), input('--cloud')] }
]

/** Jeweils ein einzelnes Argument, auch für mehrzeilige Aufträge. Die Aktion wurde am Fenstervertrag geprüft. */
export function cloudCall(prompt: string, cloud: CloudAction): { path: string; request: PerCall } {
  const request = (value: string): PerCall => ({ values: {}, input: { kind: 'argument', value } })
  switch (cloud.kind) {
    case 'claude-start':
      return { path: 'claude.cloud', request: request(prompt) }
    case 'claude-attach':
      return { path: 'claude.cloud', request: request(cloud.url) }
    case 'codex-status':
    case 'codex-diff':
      return {
        path: cloud.kind === 'codex-status' ? 'codex.cloud-status' : 'codex.cloud-diff',
        request: request(cloud.task)
      }
    case 'codex-start':
      return {
        path: 'codex.cloud-start',
        request: {
          ...request(prompt),
          values: { env: { value: cloud.environment }, branch: { value: cloud.branch } }
        }
      }
  }
}
