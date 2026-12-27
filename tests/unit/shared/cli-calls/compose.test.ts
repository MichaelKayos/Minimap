/**
 * Die Zusammensetzung eines Aufrufs (cli-aufrufe/02, ADR 0045): rein, mit Gründen statt Ausnahmen. Die Argumente von
 * Claude-Chat und Prüfung vergleicht die Aufzeichnung (`tests/unit/main/cli-calls/claude-recording.test.ts`).
 */
import { describe, expect, it } from 'vitest'
import { composeCall, entryProblem, extraProblems, requiredFlags, variableProblem } from '@src/shared/cli-calls/compose'
import { CLI_CALL_PATHS, cliCallPath } from '@src/shared/cli-calls/catalog'
import { layeredVariables } from '@src/shared/cli-calls/environment'
import type { CallValues } from '@src/shared/cli-calls/types'

const input = { kind: 'stream-json', value: '{"type":"user"}\n' } as const
const values: CallValues = { tools: { value: 'Read' }, 'permission-mode': { value: 'default' } }
const call = { values, input }
const plan = (overrides = {}, perCall: Partial<Parameters<typeof composeCall>[2]> = {}) =>
  composeCall('claude.chat', overrides, { ...call, ...perCall })

it('setzt die Vorgabe, die Werte je Aufruf und die Eingabe zusammen', () => {
  const result = plan()
  expect(result).toMatchObject({ path: 'claude.chat', provider: 'claude', mode: 'pipe', stdin: input.value, env: {} })
  if ('reason' in result) throw new Error(result.reason)
  expect(result.args.slice(0, 3)).toEqual(['--setting-sources', '', '--restricted'])
  expect(result.args).not.toContain('--safe-mode')
  expect(result.args.join(' ')).not.toContain(input.value)
})

it('nimmt --safe-mode nur mit der Abweichung, und verlangt es erst dann in --help', () => {
  const on = { entries: { 'safe-mode': 'present' } } as const
  expect(plan(on)).toMatchObject({ args: expect.arrayContaining(['--safe-mode']) })
  expect(requiredFlags('claude.chat', {})).not.toContain('--safe-mode')
  expect(requiredFlags('claude.chat', on)).toContain('--safe-mode')
})

it('verlangt in --help genau die heutige Pflichtliste', () => {
  const today = [
    '--print',
    '--restricted',
    '--setting-sources',
    '--settings',
    '--strict-mcp-config',
    '--mcp-config',
    '--disable-slash-commands',
    '--tools',
    '--disallowedTools',
    '--no-chrome',
    '--permission-mode',
    '--permission-prompt-tool',
    '--include-partial-messages',
    '--input-format',
    '--output-format',
    '--verbose',
    '--model',
    '--effort',
    '--resume',
    '--session-id'
  ]
  expect(new Set(requiredFlags('claude.chat', {}))).toEqual(new Set(today))
  expect(new Set(requiredFlags('claude.sealed-review', {}))).toEqual(new Set([...today, '--no-session-persistence']))
  expect(requiredFlags('claude.unbekannt', {})).toBeUndefined()
})

it('lässt --restricted mit bypassPermissions weg', () => {
  const bypass = plan({}, { values: { ...values, 'permission-mode': { value: 'bypassPermissions' } } })
  expect(bypass).toMatchObject({ args: expect.not.arrayContaining(['--restricted']) })
})

it('gibt einen unbekannten Weg als path-unsupported zurück', () => {
  expect(composeCall('claude.unbekannt', {}, call)).toEqual({ reason: 'path-unsupported' })
})

it.each([
  ['eine Abweichung eines Protokolleintrags', { entries: { print: 'absent' } }, {}],
  ['eine Abweichung eines Werts je Aufruf', { entries: { model: { value: 'opus' } } }, {}],
  ['ein Zusatzargument, das ein festes Flag trifft', { extra: ['--permission-mode', 'acceptEdits'] }, {}],
  ['ein Zusatzargument mit = vor dem Wert', { extra: ['--mcp-config={}'] }, {}],
  ['eine Zusatzvariable MINIMAP_AGENT_TOKEN', { env: [{ name: 'MINIMAP_AGENT_TOKEN', value: 'x' }] }, {}],
  [
    'eine Zusatzvariable mit einem anderen Namen von Minimap',
    { env: [{ name: 'minimap_inbox_turn', value: 'x' }] },
    {}
  ],
  ['ein Wert je Aufruf für einen Richtlinieneintrag', {}, { values: { ...values, 'no-chrome': 'absent' } }]
] as const)('gibt %s als flag-locked zurück', (_name, overrides, perCall) => {
  expect(plan(overrides, perCall as never)).toEqual({ reason: 'flag-locked' })
})

it.each([
  ['NUL in einem Wert je Aufruf', {}, { values: { ...values, model: { value: 'a\0b' } } }],
  ['einen unbekannten Wert je Aufruf', {}, { values: { ...values, unbekannt: 'present' } }],
  ['einen Variablennamen außerhalb des Musters', { env: [{ name: 'A-B', value: 'x' }] }, {}],
  ['NUL im Wert einer Zusatzvariable', { env: [{ name: 'A', value: 'x\0' }] }, {}],
  ['ein leeres Zusatzargument', { extra: [''] }, {}],
  ['einen Wert in --settings, der kein JSON ist', { entries: { 'disable-all-hooks': { value: 'ja' } } }, {}],
  ['eine Eingabe, die nicht zum Weg passt', {}, { input: { kind: 'argument', value: 'x' } }]
] as const)('gibt %s als value-invalid zurück', (_name, overrides, perCall) => {
  expect(plan(overrides, perCall as never)).toEqual({ reason: 'value-invalid' })
})

it('gibt ein Zusatzargument, das --help nicht nennt, als flag-unknown zurück', () => {
  expect(plan({ extra: ['--add-dir', '../docs'] }, { help: '--add-dir <dirs>' })).toMatchObject({
    args: expect.arrayContaining(['--add-dir', '../docs'])
  })
  expect(plan({ extra: ['--erfunden'] }, { help: '--add-dir <dirs>' })).toEqual({ reason: 'flag-unknown' })
})

it('legt Zusatzvariablen über die des Worktrees und Protokollvariablen über beide (cli-aufrufe/52)', () => {
  const worktree = { ORT: 'worktree', MINIMAP_AGENT_TOKEN: 'worktree', MINIMAP_PORT_BASE: '4100' }
  const overrides = { env: [{ name: 'ORT', value: 'nutzer' }] }
  expect(plan(overrides, { worktree, env: { MINIMAP_AGENT_TOKEN: 'mma_x' } })).toMatchObject({
    env: { ORT: 'nutzer', MINIMAP_AGENT_TOKEN: 'mma_x', MINIMAP_PORT_BASE: '4100' }
  })
  expect(plan({}, { worktree: { ORT: 'x\0' } })).toEqual({ reason: 'value-invalid' })
})

it('setzt Zusatzvariablen vor die Protokollvariablen, die zuletzt gewinnen', () => {
  const result = plan(
    { env: [{ name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128' }] },
    { env: { MINIMAP_AGENT_TOKEN: 'mma_x' } }
  )
  expect(result).toMatchObject({ env: { HTTPS_PROXY: 'http://127.0.0.1:3128', MINIMAP_AGENT_TOKEN: 'mma_x' } })
  if ('reason' in result) throw new Error(result.reason)
  expect(Object.keys(result.env)).toEqual(['HTTPS_PROXY', 'MINIMAP_AGENT_TOKEN'])
  expect(plan({}, { env: { FREMD: 'x' } })).toEqual({ reason: 'value-invalid' })
  // Eine Variable namens `reason` ist kein Grund.
  expect(plan({ env: [{ name: 'reason', value: 'x' }] })).toMatchObject({ env: { reason: 'x' } })
})

it('wirft nie, auch nicht bei einer unbekannten Abweichung; die wirkt nicht', () => {
  expect(plan({ entries: { verschwunden: 'present' } })).toMatchObject({ path: 'claude.chat' })
})

it('prüft Abweichungen beim Speichern mit denselben Regeln wie der Start (cli-aufrufe/08)', () => {
  expect(entryProblem('claude.chat', 'safe-mode', 'present')).toBeUndefined()
  expect(entryProblem('claude.chat', 'mcp-config', 'absent')).toBe('flag-locked')
  expect(entryProblem('claude.chat', 'print', 'absent')).toBe('flag-locked')
  expect(entryProblem('claude.chat', 'verschwunden', 'present')).toBe('unknown')
  expect(entryProblem('claude.chat', 'setting-sources', 'present')).toBe('value-invalid')
  expect(entryProblem('claude.chat', 'auto-memory', { value: 'nein' })).toBe('value-invalid')
  expect(entryProblem('claude.chat', 'auto-memory', { value: 'true' })).toBeUndefined()
  expect(entryProblem('claude.chat', 'setting-sources', { value: 'user\0' })).toBe('value-invalid')
  expect(extraProblems('claude.chat', ['--add-dir', '../docs', '--tools', 'Bash'])).toEqual([
    undefined,
    undefined,
    'flag-locked',
    undefined
  ])
  expect(extraProblems('codex.chat', ['-c', 'features.web_search=true'])).toEqual([undefined, undefined])
})

it.each([
  ['MINIMAP_AGENT_TOKEN', 'flag-locked'],
  ['CODEX_HOME', 'flag-locked'],
  ['codex_home', 'flag-locked'],
  ['ACCESS_TOKEN', 'flag-locked'],
  ['MINIMAP_ANYTHING', 'flag-locked'],
  ['HTTPS_PROXY', undefined],
  ['1X', 'value-invalid']
] as const)('Zusatzvariable %s: %s, auf jedem Weg (cli-aufrufe/08)', (name, reason) => {
  expect(variableProblem({ name, value: 'x' })).toBe(reason)
  expect(plan({ env: [{ name, value: 'x' }] })).toEqual(
    reason ? { reason } : expect.objectContaining({ path: 'claude.chat' })
  )
})

describe('der Konfigurationsordner des Kontos (mehrere-konten/04)', () => {
  const claudePaths = CLI_CALL_PATHS.filter(({ provider }) => provider === 'claude')
  const stored = (name: string) => ({ env: [{ name, value: '/alt' }] })

  it.each(claudePaths.map(({ id }) => id))('%s nennt ihn als festen Eintrag', (id) => {
    expect(cliCallPath(id)?.entries).toContainEqual(
      expect.objectContaining({ id: 'config-dir', kind: 'env', name: 'CLAUDE_CONFIG_DIR', role: 'protocol' })
    )
  })

  it('lässt sich nicht als Zusatzvariable speichern', () => {
    expect(variableProblem({ name: 'CLAUDE_CONFIG_DIR', value: '/x' })).toBe('flag-locked')
    expect(variableProblem({ name: 'claude_config_dir', value: '/x' })).toBe('flag-locked')
  })

  it('eine schon gespeicherte wirkt weiter, solange kein Konto seinen Ordner gibt', () => {
    expect(plan(stored('CLAUDE_CONFIG_DIR'))).toMatchObject({ env: { CLAUDE_CONFIG_DIR: '/alt' } })
  })

  it.each(['CLAUDE_CONFIG_DIR', 'claude_config_dir'])('der Ordner des Kontos geht vor %s', (name) => {
    const env = { CLAUDE_CONFIG_DIR: '/konto' }
    const composed = plan(stored(name), { env } as never)
    if ('reason' in composed) throw new Error(composed.reason)
    expect(composed.env).toMatchObject(env)
    // Unter Windows ist jede Schreibung dieselbe Variable; die Plattform legt den Aufruf über ihre Umgebung.
    const windows = layeredVariables(true, { Claude_Config_Dir: '/shell' }, composed.env)
    expect(Object.values(windows)).toEqual(['/konto'])
  })
})
