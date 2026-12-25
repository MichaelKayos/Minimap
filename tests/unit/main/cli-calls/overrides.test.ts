/**
 * Die Abweichungen je Weg im Hauptprozess (cli-aufrufe/08): lesen mit Rückfall und Protokoll, ändern, zurücksetzen,
 * Migration von `claudeSafeMode` und die Wirkung auf den nächsten Start über den Startdienst.
 */
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createCliCallOverrides, createCliCalls, createCliCallStore, createProgramLookup } from '@src/main/cli-calls'
import type { AgentCli } from '@src/main/ports/agent-cli'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import { createSettings } from '@src/main/settings'
import { composeCall } from '@src/shared/cli-calls/compose'
import { cliCallsOn, pipeOnly } from '@tests/fakes/cli-calls'

type Print = NonNullable<ClaudeProcess['printClaude']>

const FIXTURES = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe/cli-calls-json')

let folder: string
let data: AppData
const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-cli-overrides-'))
  data = createAppData((file) => join(folder, file))
  for (const fn of Object.values(log)) fn.mockClear()
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const fixture = (name: string, file: string = APP_FILES.cliCalls) =>
  copyFileSync(join(FIXTURES, name), join(folder, file))
const stored = () => JSON.parse(readFileSync(join(folder, APP_FILES.cliCalls), 'utf8')) as Record<string, unknown>
const store = () => createCliCallStore(jsonCallFiles(data).cliCalls, log)
const service = (legacySafeMode?: { get(): boolean; clear(): void }) =>
  createCliCallOverrides({ store: store(), ...(legacySafeMode && { legacySafeMode }) })

const chat = {
  values: { tools: { value: 'Read' }, 'permission-mode': { value: 'default' }, 'session-id': { value: 's' } },
  input: { kind: 'stream-json', value: '' }
} as const
const perCall = {
  'claude.chat': chat,
  'claude.probe': { values: { version: 'present' } },
  'claude.quota': { values: {}, input: { kind: 'stream-json', value: '{}\n' } }
} as const
const argsOf = (overrides: object, path: keyof typeof perCall = 'claude.chat') => {
  const plan = composeCall(path, overrides, perCall[path])
  return 'reason' in plan ? [] : plan.args
}

describe('Abweichungen lesen (cli-aufrufe/08)', () => {
  it('ein ungültiger Teil fällt weg und steht als cli-calls.invalid ohne Wert im Protokoll, der Rest wirkt', () => {
    fixture('abweichungen.json')
    const overrides = service()
    expect(overrides.of('claude.chat').entries).toEqual({ 'safe-mode': 'present', 'setting-sources': 'absent' })
    expect(overrides.of('claude.turn')).toEqual({})
    expect(log.info).toHaveBeenCalledWith('cli-calls.invalid', {
      path: 'claude.chat',
      part: 'entries',
      entry: 'print',
      reason: 'flag-locked'
    })
    expect(JSON.stringify(log.info.mock.calls)).not.toMatch(/127\.0\.0\.1|geheim|acceptEdits/)
    expect(argsOf(overrides.of('claude.chat'))).toEqual(expect.arrayContaining(['--safe-mode', '--add-dir', '../docs']))
  })

  it('eine kaputte Datei oder eine falsche Form gilt als Vorgabe; programs liest die Programmsuche weiter', async () => {
    fixture('paths-kaputt.json')
    expect(service().of('claude.chat')).toEqual({})
    expect(log.info).toHaveBeenCalledWith('cli-calls.invalid', { reason: 'shape' })
    const programs = {
      find: vi.fn(async () => undefined),
      version: vi.fn(),
      help: vi.fn(),
      identity: vi.fn(async () => undefined)
    }
    expect(
      createProgramLookup({ store: store(), legacyCodex: jsonCallFiles(data).legacyCodex, programs }).chosen('claude')
    ).toBe('/usr/local/bin/claude')
  })
})

describe('Ändern und Zurücksetzen (cli-aufrufe/08)', () => {
  it('nach Zurücksetzen ist der Aufruf wieder genau die Vorgabe', () => {
    const overrides = service()
    const before = argsOf(overrides.of('claude.chat'))
    expect(overrides.set('claude.chat', { part: 'entry', entry: 'no-chrome', value: 'absent' })).toEqual({
      saved: true
    })
    expect(overrides.set('claude.chat', { part: 'entry', entry: 'setting-sources', value: { value: 'user' } })).toEqual(
      {
        saved: true
      }
    )
    expect(overrides.set('claude.chat', { part: 'extra', args: ['--add-dir', '../docs'] })).toEqual({ saved: true })
    const changed = argsOf(overrides.of('claude.chat'))
    expect(changed).not.toContain('--no-chrome')
    expect(changed).toEqual(expect.arrayContaining(['--setting-sources', 'user', '--add-dir']))
    expect(overrides.reset({ scope: 'entry', path: 'claude.chat', entry: 'no-chrome' })).toEqual({ saved: true })
    expect(argsOf(overrides.of('claude.chat'))).toContain('--no-chrome')
    expect(overrides.reset({ scope: 'provider', provider: 'claude' })).toEqual({ saved: true })
    expect(argsOf(overrides.of('claude.chat'))).toEqual(before)
    expect(stored()['paths']).toBeUndefined()
  })

  it('Zurücksetzen der Zusatzvariablen nimmt alle des Wegs weg, die übrigen Teile bleiben', () => {
    const overrides = service()
    overrides.set('codex.chat', {
      part: 'env',
      variables: [
        { name: 'A', value: '1' },
        { name: 'B', value: '2' }
      ]
    })
    overrides.set('codex.chat', { part: 'extra', args: ['--x'] })
    overrides.reset({ scope: 'env', path: 'codex.chat' })
    expect(overrides.of('codex.chat')).toEqual({ extra: ['--x'] })
  })

  it.each([
    ['ein Protokolleintrag', { part: 'entry', entry: 'print', value: 'absent' }, 'flag-locked'],
    ['ein Wert je Aufruf', { part: 'entry', entry: 'model', value: { value: 'opus' } }, 'flag-locked'],
    ['ein unbekannter Eintrag', { part: 'entry', entry: 'verschwunden', value: 'present' }, 'value-invalid'],
    ['ein Zusatzargument auf ein festes Flag', { part: 'extra', args: ['--permission-mode', 'x'] }, 'flag-locked'],
    ['ein leeres Zusatzargument', { part: 'extra', args: [''] }, 'value-invalid'],
    [
      'eine Zusatzvariable von Minimap',
      { part: 'env', variables: [{ name: 'MINIMAP_MCP_TOKEN', value: 'x' }] },
      'flag-locked'
    ],
    ['eine Zusatzvariable CODEX_HOME', { part: 'env', variables: [{ name: 'CODEX_HOME', value: 'x' }] }, 'flag-locked'],
    ['ein Name außerhalb des Musters', { part: 'env', variables: [{ name: 'A B', value: 'x' }] }, 'value-invalid'],
    ['NUL im Wert', { part: 'env', variables: [{ name: 'A', value: 'x\0' }] }, 'value-invalid']
  ] as const)('weist %s beim Speichern mit %s ab und schreibt nichts', (_name, change, reason) => {
    const overrides = service()
    const changed = vi.fn()
    overrides.onChanged(changed)
    expect(overrides.set('claude.chat', change)).toEqual({ reason })
    expect(changed).not.toHaveBeenCalled()
    expect(overrides.of('claude.chat')).toEqual({})
  })

  it('meldet jede gespeicherte Änderung mit ihren Wegen; eine neuere Datei bleibt unverändert', () => {
    const overrides = service()
    const changed = vi.fn()
    overrides.onChanged(changed)
    overrides.reset({ scope: 'provider', provider: 'antigravity' })
    expect(changed).toHaveBeenCalledWith([
      'antigravity.turn',
      'antigravity.probe',
      'antigravity.terminal',
      'antigravity.quota'
    ])
    fixture('neuer.json')
    expect(overrides.set('claude.chat', { part: 'extra', args: ['--x'] })).toEqual({ reason: 'unsaved' })
    expect(stored()['version']).toBe(99)
  })
})

describe('Gleich der Vorgabe heißt zurücksetzen (cli-aufrufe/55)', () => {
  it.each([
    [
      'einem Wert',
      { part: 'entry', entry: 'setting-sources', value: { value: 'user' } },
      { part: 'entry', entry: 'setting-sources', value: { value: '' } }
    ],
    [
      'einem Profil',
      { part: 'profile', profile: 'workspace', entry: 'permission-mode', value: { value: 'auto' } },
      { part: 'profile', profile: 'workspace', entry: 'permission-mode', value: { value: 'acceptEdits' } }
    ]
  ] as const)('bei %s bleibt keine Abweichung in der Datei', (_name, other, fallback) => {
    const overrides = service()
    overrides.set('claude.chat', other)
    expect(stored()['paths']).toBeDefined()
    expect(overrides.set('claude.chat', fallback)).toEqual({ saved: true })
    expect(stored()['paths']).toBeUndefined()
  })
})

describe('Abgesicherter Modus auf allen Wegen (cli-aufrufe/55)', () => {
  const paths = ['claude.chat', 'claude.sealed-review', 'claude.probe', 'claude.quota']

  it('schreibt einmal, meldet einmal alle Wege und lässt die übrigen Werte', () => {
    const overrides = service()
    overrides.set('claude.chat', { part: 'entry', entry: 'no-chrome', value: 'absent' })
    const changed = vi.fn()
    overrides.onChanged(changed)
    const update = vi.spyOn(data, 'update')
    expect(overrides.setSafeMode(true)).toEqual({ saved: true })
    expect(update).toHaveBeenCalledTimes(1)
    expect(changed.mock.calls).toEqual([[paths]])
    expect(overrides.safeModeState()).toBe('on')
    expect(overrides.of('claude.chat').entries).toEqual({ 'no-chrome': 'absent', 'safe-mode': 'present' })
    expect(overrides.setSafeMode(false)).toEqual({ saved: true })
    expect(overrides.safeModeState()).toBe('off')
    expect(stored()['paths']).toEqual({ 'claude.chat': { entries: { 'no-chrome': 'absent' } } })
  })

  it('scheitert das Schreiben, gilt er auf keinem Weg, und nichts wird gemeldet', () => {
    const overrides = service()
    const changed = vi.fn()
    overrides.onChanged(changed)
    vi.spyOn(data, 'update').mockReturnValue({ ok: false, reason: 'io' })
    expect(overrides.setSafeMode(true)).toEqual({ reason: 'unsaved' })
    expect(changed).not.toHaveBeenCalled()
    expect(paths.map((path) => overrides.of(path))).toEqual([{}, {}, {}, {}])
    expect(overrides.safeModeState()).toBe('off')
  })

  it('nennt einen gemischten Stand; der Schalter setzt dann alle', () => {
    const overrides = service()
    overrides.set('claude.probe', { part: 'entry', entry: 'safe-mode', value: 'present' })
    expect(overrides.safeModeState()).toBe('mixed')
    overrides.setSafeMode(true)
    expect(overrides.safeModeState()).toBe('on')
  })
})

describe('Migration von claudeSafeMode (cli-aufrufe/08)', () => {
  it('Datei mit claudeSafeMode: true ergibt --safe-mode in Chat, Prüfung, Proben und Kontingent; danach gilt nur cli-calls.json', () => {
    fixture('settings-safe-mode-2026-12.json', APP_FILES.settings)
    const settings = createSettings({ store: jsonSettings(data), broadcast: () => {}, log })
    const legacy = { get: () => settings.get('claudeSafeMode'), clear: () => settings.set('claudeSafeMode', false) }
    const overrides = service(legacy)
    expect(overrides.safeMode()).toBe(true)
    expect(argsOf(overrides.of('claude.chat'))).toContain('--safe-mode')
    expect(overrides.of('claude.sealed-review').entries).toEqual({ 'safe-mode': 'present' })
    expect(argsOf(overrides.of('claude.probe'), 'claude.probe')).toContain('--safe-mode')
    expect(argsOf(overrides.of('claude.quota'), 'claude.quota')).toContain('--safe-mode')
    expect(overrides.of('claude.turn')).toEqual({})
    expect(settings.get('claudeSafeMode')).toBe(false)
    expect(stored()['paths']).toEqual({
      'claude.chat': { entries: { 'safe-mode': 'present' } },
      'claude.sealed-review': { entries: { 'safe-mode': 'present' } },
      'claude.probe': { entries: { 'safe-mode': 'present' } },
      'claude.quota': { entries: { 'safe-mode': 'present' } }
    })
    // Zurücksetzen holt den alten Schlüssel nicht zurück, auch nicht in einem neuen Lauf.
    overrides.reset({ scope: 'provider', provider: 'claude' })
    expect(service(legacy).safeMode()).toBe(false)
  })

  it('ohne den alten Schlüssel bleibt alles bei der Vorgabe, ohne zu schreiben', () => {
    const legacy = { get: vi.fn(() => false), clear: vi.fn() }
    expect(service(legacy).safeMode()).toBe(false)
    expect(legacy.clear).not.toHaveBeenCalled()
  })

  it('lässt sich cli-calls.json nicht schreiben, wirkt der alte Wert weiter und bleibt stehen', () => {
    fixture('neuer.json')
    const legacy = { get: vi.fn(() => true), clear: vi.fn() }
    expect(service(legacy).safeMode()).toBe(true)
    expect(legacy.clear).not.toHaveBeenCalled()
  })
})

describe('Wirkung auf den nächsten Start (cli-aufrufe/08)', () => {
  it('der Prozess bekommt die Zusatzvariable; ein laufender Start behält seinen Aufruf', async () => {
    const overrides = service()
    let release: () => void = () => {}
    const spawn = vi.fn<AgentCli['spawn']>(
      () => new Promise((resolve) => (release = () => resolve({ exitCode: 0, stderr: '' })))
    )
    const calls = createCliCalls(pipeOnly(spawn), (path) => overrides.of(path))
    overrides.set('claude.chat', { part: 'env', variables: [{ name: 'HTTPS_PROXY', value: 'http://proxy' }] })
    const options = { deadline: Date.now() + 1000, signal: new AbortController().signal }
    const running = calls.start('claude.chat', chat, options, () => {})
    await vi.waitFor(() => expect(spawn).toHaveBeenCalledTimes(1))
    overrides.set('claude.chat', { part: 'env', variables: [{ name: 'HTTPS_PROXY', value: 'http://anders' }] })
    expect(spawn.mock.calls[0]![0].env).toEqual({ HTTPS_PROXY: 'http://proxy' })
    release()
    await running
    const next = calls.start('claude.chat', chat, options, () => {})
    await vi.waitFor(() => expect(spawn).toHaveBeenCalledTimes(2))
    expect(spawn.mock.calls[1]![0].env).toEqual({ HTTPS_PROXY: 'http://anders' })
    release()
    await next
  })

  it('ein Flag, das claude --help nicht nennt, ist beim Start flag-unknown; ohne lesbare Hilfe nicht prüfbar', async () => {
    const overrides = service()
    overrides.set('claude.turn', { part: 'extra', args: ['--erfunden'] })
    let help = 'Usage: claude [options]\n  --add-dir <dirs>\n'
    const printClaude = vi.fn<Print>(async (args, _options, stdout) => {
      if (args.includes('--help')) stdout(help)
      return { exitCode: 0, stderr: '' }
    })
    // Je Dienst eine eigene Programmsuche, sie merkt sich die gelesene Hilfe (cli-aufrufe/49).
    const callsOver = () => cliCallsOn({ printClaude }, (path) => overrides.of(path))
    const calls = callsOver()
    const turn = {
      values: { 'permission-mode': { value: 'plan' }, 'session-id': { value: 's' } },
      input: { kind: 'stdin-text', value: 'x' }
    } as const
    const options = { deadline: Date.now() + 1000, signal: new AbortController().signal }
    expect(await calls.start('claude.turn', turn, options, () => {})).toEqual({ reason: 'flag-unknown' })
    overrides.set('claude.turn', { part: 'extra', args: ['--add-dir', '../docs'] })
    expect(await calls.start('claude.turn', turn, options, () => {})).toEqual({ exitCode: 0, stderr: '' })
    expect(printClaude.mock.calls.at(-1)![0]).toEqual(expect.arrayContaining(['--add-dir', '../docs']))
    help = ''
    overrides.set('claude.turn', { part: 'extra', args: ['--erfunden'] })
    expect(await callsOver().start('claude.turn', turn, options, () => {})).toEqual({ exitCode: 0, stderr: '' })
  })

  it('die Hilfe für diese Prüfung fragt die Probe mit ihren Abweichungen, auch mit --safe-mode (Q29)', async () => {
    const overrides = service()
    overrides.set('claude.turn', { part: 'extra', args: ['--add-dir', '../docs'] })
    overrides.set('claude.probe', { part: 'entry', entry: 'safe-mode', value: 'present' })
    const printClaude = vi.fn<Print>(async (args, _options, stdout) => {
      if (args.includes('--help')) stdout('Usage: claude [options]\n  --add-dir <dirs>\n')
      return { exitCode: 0, stderr: '' }
    })
    const calls = cliCallsOn({ printClaude }, (path) => overrides.of(path))
    const turn = {
      values: { 'permission-mode': { value: 'plan' }, 'session-id': { value: 's' } },
      input: { kind: 'stdin-text', value: 'x' }
    } as const
    const options = { deadline: Date.now() + 1000, signal: new AbortController().signal }
    expect(await calls.start('claude.turn', turn, options, () => {})).toEqual({ exitCode: 0, stderr: '' })
    expect(printClaude.mock.calls[0]![0]).toEqual(['--safe-mode', '--setting-sources', '', '--help'])
  })
})
