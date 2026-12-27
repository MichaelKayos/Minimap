/**
 * Die Wege von Codex im Aufrufkatalog (cli-aufrufe/04): `-c`-Schlüssel als Einträge mit Rolle, `rpc` nur lesend und je
 * Chat-Profil, der Chat nur auf Windows x64. Die genauen Argumente vergleicht die Aufzeichnung
 * (`tests/unit/main/cli-calls/codex-recording.test.ts`).
 */
import { expect, it } from 'vitest'
import { cliCallPath } from '@src/shared/cli-calls/catalog'
import { CODEX_THREAD_POLICY, codexServerValues, codexTurnPolicy } from '@src/shared/cli-calls/codex'
import { composeCall, pathSupported, requiredFlags } from '@src/shared/cli-calls/compose'
import { launchEnvironment } from '@src/shared/cli-calls/environment'
import type { ProfileId } from '@src/shared/cli-calls/types'

const chat = cliCallPath('codex.chat')!
const rpcItems = { kind: 'rpc-items', value: '' } as const
const onWindows = { values: codexServerValues(true), input: rpcItems, system: 'win32-x64' }

it('führt die Wege von Codex', () => {
  for (const id of ['codex.chat', 'codex.probe', 'codex.terminal', 'codex.quota', 'codex.account', 'codex.sign-in'])
    expect(cliCallPath(id), id).toMatchObject({ provider: 'codex' })
})

it('führt jeden -c-Schlüssel als eigenen Eintrag mit Rolle, app-server --listen stdio:// als Protokoll', () => {
  const config = chat.entries.filter((entry) => entry.kind === 'config')
  expect(config.map((entry) => entry.id)).toEqual(config.map((entry) => 'config.' + entry.name))
  const role = (name: string) => config.find((entry) => entry.name === name)?.role
  expect(role('model_provider')).toBe('protocol')
  expect(role('windows.sandbox')).toBe('policy')
  expect(role('features.shell_snapshot')).toBe('policy')
  expect(role('shell_environment_policy.exclude')).toBe('protocol')
  expect(role('features.shell_tool')).toBe('call')
  // Der Server `minimap` steht im `config` des Threads (agenten-zugriff/27), nicht hinter `-c`.
  expect(config.filter((entry) => entry.name.startsWith('mcp_servers'))).toEqual([])
  expect(chat.entries.find((entry) => entry.name === 'thread/start.config')).toMatchObject({
    kind: 'rpc',
    role: 'call'
  })
  expect(chat.entries.slice(0, 2)).toMatchObject([
    { kind: 'argument', name: 'app-server', role: 'protocol', default: { value: ['app-server'] }, help: false },
    { kind: 'flag', name: '--listen', role: 'protocol', default: { value: 'stdio://' } }
  ])
  expect(requiredFlags('codex.chat', {})).toEqual(['--listen'])
})

it('führt CODEX_HOME und ACCESS_TOKEN als feste, gekürzte Variablen', () => {
  const variable = (name: string) => chat.entries.find((entry) => entry.kind === 'env' && entry.name === name)
  expect(variable('CODEX_HOME')).toMatchObject({ role: 'protocol', secret: true })
  expect(variable('ACCESS_TOKEN')).toMatchObject({ role: 'protocol', secret: true })
  const locked = composeCall('codex.chat', { env: [{ name: 'codex_home', value: 'C:\\anders' }] }, onWindows)
  expect(locked).toEqual({ reason: 'flag-locked' })
})

it('zeigt die RPC-Werte je Chat-Profil, wie Thread und Turn sie senden', () => {
  const preview = (profile: ProfileId, shell: boolean) => {
    const policy = codexTurnPolicy({ profile, cwd: 'C:\\repo' }, shell)
    const values = {
      'turn-approval-policy': { value: JSON.stringify(policy.approvalPolicy) },
      'turn-sandbox-policy': { value: JSON.stringify(policy.sandboxPolicy) }
    }
    const call = { ...onWindows, values: { ...onWindows.values, ...values }, profile: { id: profile, shell } }
    const plan = composeCall('codex.chat', {}, call)
    return 'reason' in plan ? plan : plan.rpc
  }
  // Der Thread folgt dem Profil (Q43).
  const thread = { 'thread/start.sandbox': '"read-only"', 'thread/start.approvalPolicy': '"never"' }
  const writes = { 'thread/start.sandbox': '"workspace-write"', 'thread/start.approvalPolicy': '"never"' }
  const readOnly = '{"type":"readOnly","networkAccess":false}'
  expect(preview('read-only', false)).toEqual({
    ...thread,
    'turn/start.approvalPolicy': '"never"',
    'turn/start.sandboxPolicy': readOnly
  })
  expect(preview('approval', true)).toMatchObject({
    'thread/start.approvalPolicy': '"untrusted"',
    'turn/start.approvalPolicy': '"untrusted"'
  })
  expect(preview('workspace', true)).toEqual({
    ...writes,
    'turn/start.approvalPolicy': '"never"',
    'turn/start.sandboxPolicy': JSON.stringify({
      type: 'workspaceWrite',
      writableRoots: ['C:\\repo'],
      networkAccess: false,
      excludeTmpdirEnvVar: true,
      excludeSlashTmp: true
    })
  })
  // „Ohne Rückfragen“ (`full`) schreibt wie `workspace` im Arbeitsordner, ohne Rückfrage, auch mit Shell (Q31).
  expect(preview('full', false)).toEqual(preview('workspace', false))
  expect(preview('full', true)).toEqual(preview('workspace', true))
  expect(CODEX_THREAD_POLICY).toEqual({ sandbox: 'read-only', approvalPolicy: 'never' })
  // Ohne Wert je Turn zeigt die Vorschau das Leseprofil.
  expect(composeCall('codex.chat', {}, onWindows)).toMatchObject({
    rpc: { 'turn/start.approvalPolicy': '"never"', 'turn/start.sandboxPolicy': readOnly }
  })
})

it('weist eine Abweichung auf RPC-Werte und festen -c-Schlüsseln ab', () => {
  for (const id of ['thread-sandbox', 'turn-approval-policy', 'turn-sandbox-policy', 'config.model_provider']) {
    const overrides = { entries: { [id]: { value: '"danger-full-access"' } } }
    expect(composeCall('codex.chat', overrides, onWindows), id).toEqual({ reason: 'flag-locked' })
  }
  const sandbox = { entries: { 'config.windows.sandbox': 'absent' } } as const
  const plan = composeCall('codex.chat', sandbox, onWindows)
  if ('reason' in plan) throw new Error(plan.reason)
  expect(plan.args.join(' ')).not.toContain('windows.sandbox')
})

it('weist -c auf feste Schlüssel als Zusatzargument ab, Richtlinienschlüssel nicht', () => {
  const extra = (args: string[]) => composeCall('codex.chat', { extra: args }, onWindows)
  expect(extra(['-c', 'model_provider="openai"'])).toEqual({ reason: 'flag-locked' })
  expect(extra(['--config=features.shell_tool=true'])).toEqual({ reason: 'flag-locked' })
  expect(extra(['-c', 'mcp_servers.minimap.command="x"'])).toEqual({ reason: 'flag-locked' })
  expect(extra(['-c', 'windows.sandbox="elevated"'])).toMatchObject({
    args: expect.arrayContaining(['-c', 'windows.sandbox="elevated"'])
  })
})

it.each([
  ['win32-x64', true],
  ['win32-arm64', false],
  ['darwin-arm64', false],
  ['linux-x64', false],
  [undefined, false]
])('begrenzt den Chat auf Windows x64: %s', (system, supported) => {
  expect(pathSupported('codex.chat', system)).toBe(supported)
  const { system: _windows, ...call } = onWindows
  const plan = composeCall('codex.chat', {}, { ...call, ...(system && { system }) })
  if (supported) expect(plan).toMatchObject({ path: 'codex.chat', mode: 'pipe' })
  else expect(plan).toEqual({ reason: 'path-unsupported' })
  // Kontingent, Proben und Terminal kennen keine solche Grenze.
  expect(pathSupported('codex.quota', system)).toBe(true)
})

it('setzt den Prompt des Terminals nach die Zusatzargumente und lässt ihn leer weg', () => {
  const terminal = (value: string, extra: string[] = []) =>
    composeCall('codex.terminal', { extra }, { values: {}, input: { kind: 'argument', value } })
  expect(terminal('')).toMatchObject({ args: [], stdin: '' })
  expect(terminal('Bitte -c x', ['--enable', 'foo'])).toMatchObject({ args: ['--enable', 'foo', '--', 'Bitte -c x'] })
  expect(terminal('a\0b')).toEqual({ reason: 'value-invalid' })
  expect(terminal('x', ['--'])).toEqual({ reason: 'flag-locked' })
})

it('erbt je Weg: Allowlist ohne Rücksicht auf die Schreibung, im Kontingent und Terminal alles', () => {
  const source = { Path: 'bin', ComSpec: 'cmd', OPENAI_API_KEY: 'k', HOME: 'h', LEER: undefined }
  const env = { CODEX_HOME: 'p', ACCESS_TOKEN: 't' }
  expect(launchEnvironment({ path: 'codex.chat', env }, source, true)).toEqual({ Path: 'bin', ComSpec: 'cmd', ...env })
  expect(launchEnvironment({ path: 'codex.quota', env: {} }, source, true)).toEqual({
    Path: 'bin',
    ComSpec: 'cmd',
    OPENAI_API_KEY: 'k',
    HOME: 'h'
  })
  expect(launchEnvironment({ path: 'unbekannt', env }, source, true)).toEqual(env)
})

it('erkennt in der Hilfe auch Flags mit Ziffern', () => {
  const help = '      --ws-token-sha256 <HEX>\n  -c, --config <key=value>'
  const call = (extra: string[]) => composeCall('codex.chat', { extra }, { ...onWindows, help })
  expect(call(['--ws-token-sha256', 'ab'])).toMatchObject({ path: 'codex.chat' })
  expect(call(['--unbekannt'])).toEqual({ reason: 'flag-unknown' })
})
