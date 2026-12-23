/**
 * Abweichungen der Profilabbildung im Hauptprozess (cli-aufrufe/29): lesen mit Rückfall und `cli-calls.invalid`, ändern
 * und zurücksetzen je Wert, je Profil und alle; `read-only` und Codex-RPC bleiben fest; der nächste Start und die
 * Prüfungen des Adapters nehmen die wirksame Abbildung.
 */
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createCliCallOverrides, createCliCalls, withStoredOverrides } from '@src/main/cli-calls'
import type { AgentCli } from '@src/main/ports/agent-cli'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import { pipeOnly } from '@tests/fakes/cli-calls'

const FIXTURES = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe/cli-calls-json')

let folder: string
let data: AppData
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-cli-profiles-'))
  data = createAppData((file) => join(folder, file))
  for (const fn of Object.values(log)) fn.mockClear()
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const service = () => createCliCallOverrides({ file: jsonCallFiles(data).cliCalls, log })
const stored = () => JSON.parse(readFileSync(join(folder, APP_FILES.cliCalls), 'utf8')) as Record<string, unknown>
const mode = (value: string) =>
  ({ part: 'profile', profile: 'workspace', entry: 'permission-mode', value: { value } }) as const

describe('Profilabbildung lesen (cli-aufrufe/29)', () => {
  it('ungültige Werte fallen auf die Vorgabe und stehen ohne Wert als cli-calls.invalid im Protokoll', () => {
    copyFileSync(join(FIXTURES, 'profile.json'), join(folder, APP_FILES.cliCalls))
    const overrides = service()
    expect(overrides.of('claude.chat').profiles).toEqual({ workspace: { 'permission-mode': { value: 'dontAsk' } } })
    expect(overrides.of('codex.chat')).toEqual({})
    expect(log.info).toHaveBeenCalledWith('cli-calls.invalid', {
      path: 'claude.chat',
      part: 'profiles',
      profile: 'read-only',
      entry: 'tools',
      reason: 'flag-locked'
    })
    expect(JSON.stringify(log.info.mock.calls)).not.toMatch(/dangerFullAccess|opus|admin|Bash/)
  })

  it('eine kaputte Datei gilt als Vorgabe', () => {
    copyFileSync(join(FIXTURES, 'kaputt.json'), join(folder, APP_FILES.cliCalls))
    expect(service().of('claude.chat').profiles).toBeUndefined()
  })
})

describe('Profilabbildung ändern (cli-aufrufe/29)', () => {
  it('read-only, Codex-RPC und Fremdes werden nicht gespeichert', () => {
    const overrides = service()
    const listener = vi.fn()
    overrides.onChanged(listener)
    const readOnly = { part: 'profile', profile: 'read-only', entry: 'tools', value: { value: 'Bash' } } as const
    expect(overrides.set('claude.chat', readOnly)).toEqual({ reason: 'flag-locked' })
    const sandbox = { value: '{"type":"dangerFullAccess"}' }
    const codex = { part: 'profile', profile: 'full', entry: 'turn-sandbox-policy', value: sandbox } as const
    expect(overrides.set('codex.chat', codex)).toEqual({ reason: 'flag-locked' })
    const model = { part: 'profile', profile: 'workspace', entry: 'model', value: { value: 'opus' } } as const
    expect(overrides.set('claude.chat', model)).toEqual({ reason: 'value-invalid' })
    expect(overrides.set('claude.chat', { ...mode('x'), value: { value: ['x'] } })).toEqual({
      reason: 'value-invalid'
    })
    expect(listener).not.toHaveBeenCalled()
    expect(overrides.of('claude.chat')).toEqual({})
  })

  it('speichert je Weg und Profil und meldet den Weg', () => {
    const overrides = service()
    const listener = vi.fn()
    overrides.onChanged(listener)
    expect(overrides.set('claude.chat', mode('dontAsk'))).toEqual({ saved: true })
    expect(listener).toHaveBeenCalledWith(['claude.chat'])
    expect(stored()['paths']).toEqual({
      'claude.chat': { profiles: { workspace: { 'permission-mode': { value: 'dontAsk' } } } }
    })
  })

  it('zurücksetzen je Wert, je Profil, alle Profile des Wegs, der Weg und der Anbieter', () => {
    const overrides = service()
    const tools = {
      part: 'profile',
      profile: 'workspace',
      entry: 'disallowed-tools',
      value: { value: 'Bash,Edit' }
    } as const
    const full = {
      part: 'profile',
      profile: 'full',
      entry: 'permission-mode',
      value: { value: 'acceptEdits' }
    } as const
    const fill = () => {
      overrides.set('claude.chat', mode('dontAsk'))
      overrides.set('claude.chat', tools)
      overrides.set('claude.chat', full)
    }
    fill()
    overrides.reset({ scope: 'profile-entry', path: 'claude.chat', profile: 'workspace', entry: 'disallowed-tools' })
    expect(overrides.of('claude.chat').profiles).toEqual({
      workspace: { 'permission-mode': { value: 'dontAsk' } },
      full: { 'permission-mode': { value: 'acceptEdits' } }
    })
    overrides.reset({ scope: 'profile', path: 'claude.chat', profile: 'workspace' })
    expect(overrides.of('claude.chat').profiles).toEqual({ full: { 'permission-mode': { value: 'acceptEdits' } } })
    overrides.set('claude.chat', { part: 'extra', args: ['--add-dir', 'x'] })
    overrides.reset({ scope: 'profiles', path: 'claude.chat' })
    expect(overrides.of('claude.chat')).toEqual({ extra: ['--add-dir', 'x'] })
    fill()
    overrides.reset({ scope: 'path', path: 'claude.chat' })
    expect(overrides.of('claude.chat')).toEqual({})
    fill()
    overrides.reset({ scope: 'provider', provider: 'claude' })
    expect(overrides.of('claude.chat')).toEqual({})
  })

  it('speichert und setzt die Zeile mit Shell für sich zurück; eine alte Datei gilt für beide Zeilen (Q42)', () => {
    data.update(APP_FILES.cliCalls, () => ({
      paths: { 'claude.chat': { profiles: { approval: { 'disallowed-tools': { value: 'Bash,Edit' } } } } }
    }))
    const overrides = service()
    const shellDisallowed = {
      part: 'profile',
      profile: 'approval',
      entry: 'disallowed-tools',
      value: { value: 'Edit' }
    } as const
    expect(overrides.set('claude.chat', { ...shellDisallowed, shell: true })).toEqual({ saved: true })
    expect(stored()['paths']).toEqual({
      'claude.chat': {
        profiles: {
          approval: { 'disallowed-tools': { value: 'Bash,Edit' } },
          'approval+shell': { 'disallowed-tools': { value: 'Edit' } }
        }
      }
    })
    expect(overrides.set('claude.chat', { ...shellDisallowed, entry: 'permission-mode', shell: true })).toEqual({
      reason: 'value-invalid'
    })
    overrides.reset({
      scope: 'profile-entry',
      path: 'claude.chat',
      profile: 'approval',
      entry: 'disallowed-tools',
      shell: true
    })
    expect(overrides.of('claude.chat').profiles).toEqual({
      approval: { 'disallowed-tools': { value: 'Bash,Edit' } },
      'approval+shell': {}
    })
  })
})

describe('Wirkung auf den nächsten Start (cli-aufrufe/29)', () => {
  const chat = (profile: 'workspace' | 'read-only') =>
    ({ values: {}, profile: { id: profile }, input: { kind: 'stream-json', value: '' } }) as const
  const options = { deadline: Date.now() + 60000, signal: new AbortController().signal }
  const modeOf = (args: readonly string[]) => args[args.indexOf('--permission-mode') + 1]

  it('der nächste Start und die Prüfung des Adapters nehmen dieselbe Abbildung', async () => {
    const overrides = service()
    const spawn = vi.fn<AgentCli['spawn']>(async () => ({ exitCode: 0, stderr: '' }))
    const calls = createCliCalls(pipeOnly(spawn), (path) => overrides.of(path))
    await calls.start('claude.chat', chat('workspace'), options, () => {})
    expect(modeOf(spawn.mock.calls[0]![0].args)).toBe('acceptEdits')
    expect(calls.profile('claude.chat', { id: 'workspace' })?.['permission-mode']).toEqual({ value: 'acceptEdits' })
    overrides.set('claude.chat', mode('dontAsk'))
    await calls.start('claude.chat', chat('workspace'), options, () => {})
    expect(modeOf(spawn.mock.calls[1]![0].args)).toBe('dontAsk')
    expect(calls.profile('claude.chat', { id: 'workspace' })?.['permission-mode']).toEqual({ value: 'dontAsk' })
    await calls.start('claude.chat', chat('read-only'), options, () => {})
    expect(modeOf(spawn.mock.calls[2]![0].args)).toBe('default')
  })

  it('auch über die nachgereichten Abweichungen des Zusammenbaus und mit eigenen des Aufrufs', async () => {
    const overrides = service()
    overrides.set('claude.chat', mode('dontAsk'))
    const spawn = vi.fn<AgentCli['spawn']>(async () => ({ exitCode: 0, stderr: '' }))
    const calls = withStoredOverrides(createCliCalls(pipeOnly(spawn)), (path) => overrides.of(path))
    expect(calls.profile('claude.chat', { id: 'workspace' })?.['permission-mode']).toEqual({ value: 'dontAsk' })
    const own = { ...chat('workspace'), overrides: { entries: { 'no-chrome': 'absent' } } } as const
    await calls.start('claude.chat', own, options, () => {})
    expect(modeOf(spawn.mock.calls[0]![0].args)).toBe('dontAsk')
  })
})

describe('Dialogstart folgt dem Terminalprofil (Q44)', () => {
  it('Vorschau und Profile von claude.background zeigen die Abweichung des Terminals', () => {
    const overrides = service()
    expect(overrides.set('claude.terminal', mode('dontAsk'))).toEqual({ saved: true })
    expect(overrides.set('claude.background', mode('auto'))).toEqual({ reason: 'flag-locked' })
    const preview = overrides.preview('claude.background', { id: 'workspace' })
    expect('args' in preview && preview.args).toContain('--permission-mode=dontAsk')
    const workspace = overrides.profiles('claude.background').find((item) => item.profile === 'workspace')
    expect(workspace).toMatchObject({ from: 'claude.terminal', locked: true })
    expect(workspace?.rows[0]).toMatchObject({ value: { value: 'dontAsk' }, state: 'locked' })
  })
})
