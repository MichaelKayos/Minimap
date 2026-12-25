import { readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBackgroundTurns } from '@src/main/adapters/claude-provider/background-turns'
import { claudeTurnSettings } from '@src/main/adapters/claude-provider'
import { runClaudePrint } from '@src/main/adapters/platform/claude-print-process'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { attachIdFrom } from '@src/shared/claude/claude-cli'
import { sid } from '@tests/fakes/session-id'
import { cliCallsOn } from '@tests/fakes/cli-calls'

const sessionId = sid('19f86d5c-9505-40a8-b0bd-ad153110bcac')
const recordings = resolve('fixtures/cli-aufrufe')
const attachId = attachIdFrom('19f86d5c')!
const answer = '--etwas\nAntwort mit & und Leerzeichen'
const callSchema = v.object({ args: v.array(v.string()) })
/** Eine Aufzeichnung ist die Liste der Aufrufe oder der eine. */
const recordingSchema = v.union([v.array(callSchema), callSchema])
/** Die Argumente eines aufgezeichneten Starts von Minimap, wie der Auftrag sie danach speichert: ohne `--bg` und Prompt. */
function savedFlags(recording: string): string[] {
  const stored = v.parse(recordingSchema, JSON.parse(readFileSync(join(recordings, recording + '.json'), 'utf8')))
  const { args } = Array.isArray(stored) ? stored[0]! : stored
  const end = args.indexOf('--')
  // Claude ergänzt das Modell, das die Session bekam (gesehen mit 2.1.355).
  return [...args.slice(0, end < 0 ? undefined : end).filter((flag) => flag !== '--bg'), '--model', 'haiku']
}
const dialogFlags = savedFlags('claude-background/start-server')
const fakeCli = String.raw`
const args = process.argv.slice(1)
if (args.includes('auth')) {
  console.log(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }))
} else if (args[0] !== '--bg' || args.length !== 5 || args.at(-1)?.trim() === 'KOPIE') {
  console.log('backgrounded · 9ce28bec')
  console.error('note: background session 19f86d5c keeps its own saved options, so the flags you passed started a copy as 9ce28bec.')
} else {
  console.log('backgrounded · 19f86d5c')
}
`

describe('Fortsetzen der Claude-Hintergrundsession mit Ersatz-CLI', () => {
  let directory: string
  let cwd: string
  let job: string
  const print = vi.fn<NonNullable<ClaudeProcess['printClaude']>>((args, options, stdout) =>
    runClaudePrint(
      process.execPath,
      ['-e', fakeCli, '--', ...args],
      process.env,
      options,
      stdout,
      process.platform === 'win32'
    )
  )

  function adapter(defaults?: Parameters<typeof createBackgroundTurns>[2]) {
    return createBackgroundTurns(
      cliCallsOn({ printClaude: print }),
      claudeTurnSettings({ claudeDir: () => directory, managedSettingsDir: () => join(directory, 'managed') }),
      defaults
    )
  }

  async function save(patch: Record<string, unknown> = {}) {
    await writeFile(
      job,
      JSON.stringify({
        backend: 'daemon',
        cwd,
        sessionId,
        state: 'stopped',
        respawnFlags: dialogFlags,
        ...patch
      })
    )
  }

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'minimap-claude-resume-'))
    cwd = join(directory, 'project')
    const jobFolder = join(directory, 'jobs', attachId)
    await mkdir(cwd)
    await mkdir(jobFolder, { recursive: true })
    job = join(jobFolder, 'state.json')
    print.mockClear()
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('übergibt die mehrzeilige Antwort ohne zusätzliche Flags an die Originalsession', async () => {
    await save()
    const result = await adapter().resume(sessionId, attachId, cwd, answer, async () => true)
    expect(result).toEqual({ value: { attachId, copy: false } })
    expect(print.mock.calls.at(-1)?.[0]).toEqual(['--bg', '--resume', sessionId, '--', answer])
    expect(print.mock.calls.at(-1)?.[1]).toMatchObject({ cwd, stdin: '' })
  })

  it('setzt auch eine Session fort, deren Datensatz nach dem Stopp auf done bleibt (agent-inbox/62)', async () => {
    await save({ state: 'done' })
    expect(await adapter().resume(sessionId, attachId, cwd, answer, async () => true)).toHaveProperty('value')
    expect(await adapter().resume(sessionId, attachId, cwd, answer, async () => false)).toEqual({ reason: 'failed' })
    expect(print.mock.calls.filter(([args]) => args.includes('--bg'))).toHaveLength(1)
  })

  it.each([
    { job: { respawnFlags: undefined }, label: 'fehlenden Startoptionen' },
    { job: { providerEnv: { ANTHROPIC_BASE_URL: 'https://example.invalid' } }, label: 'anderem Anbieter' },
    { job: { sessionId: '00000000-0000-4000-8000-000000000001' }, label: 'fremder Session-ID' },
    { job: { cwd: tmpdir() }, label: 'anderem Arbeitsordner' }
  ])('hält bei $label gar nicht erst an und nennt den Grund', async ({ job: patch }) => {
    await save(patch)
    const reason = 'session-options-unreadable'
    expect(await adapter().resumable(sessionId, attachId, cwd)).toEqual({ reason })
    expect(await adapter().resume(sessionId, attachId, cwd, answer, async () => true)).toEqual({ reason })
    expect(print.mock.calls.some(([args]) => args.includes('--bg'))).toBe(false)
  })

  it.each([
    { job: { state: 'working' }, label: 'laufender Session' },
    { job: { state: 'blocked' }, label: 'wartender Session' },
    { job: { state: 'done', pid: 7 }, label: 'fertiger Session mit Prozess' },
    { job: { state: 'done', status: 'idle' }, label: 'fertiger Session mit Status' }
  ])('sendet keine Antwort bei $label', async ({ job: patch }) => {
    await save(patch)
    expect(await adapter().resume(sessionId, attachId, cwd, answer, async () => true)).toEqual({ reason: 'failed' })
    expect(print.mock.calls.some(([args]) => args.includes('--bg'))).toBe(false)
  })

  it('erkennt eine von der Ersatz-CLI auf stderr gemeldete Kopie', async () => {
    await save()
    const result = await adapter().resume(sessionId, attachId, cwd, 'KOPIE', async () => true)
    expect(result).toEqual({ value: { attachId: '9ce28bec', copy: true } })
  })

  it('sendet die Antwort bis 32 000 Bytes ganz und lehnt darüber mit too-large ab, ohne Prozess (Q25)', async () => {
    await save()
    // Genau 32 000 Bytes: Das Zeichen aus vier Bytes endet an der Grenze; ein Byte mehr ist zu lang.
    const exact = 'a '.repeat(15_998) + '🛠'
    expect(Buffer.byteLength(exact)).toBe(32_000)
    expect(await adapter().resume(sessionId, attachId, cwd, exact, async () => true)).toHaveProperty('value')
    expect(print.mock.calls.at(-1)?.[0]).toEqual(['--bg', '--resume', sessionId, '--', exact])
    expect(Buffer.from(print.mock.calls.at(-1)?.[0].at(-1) ?? '', 'utf8').byteLength).toBe(32_000)
    print.mockClear()
    expect(Buffer.byteLength(exact + 'z')).toBe(32_001)
    for (const long of [exact + 'z', 'a b'.repeat(10_666) + '🛠'])
      expect(await adapter().resume(sessionId, attachId, cwd, long, async () => true)).toEqual({ reason: 'too-large' })
    expect(print).not.toHaveBeenCalled()
  })

  it('entfernt Steuerzeichen und sendet ohne Text keine Antwort', async () => {
    await save()
    await adapter().resume(sessionId, attachId, cwd, '\u001b[1mja\u001b[0m bitte\r\nweiter\0', async () => true)
    expect(print.mock.calls.at(-1)?.[0].at(-1)).toBe('[1mja[0m bitte\nweiter')
    print.mockClear()
    for (const empty of ['', ' \n', '\0'])
      expect(await adapter().resume(sessionId, attachId, cwd, empty, async () => true)).toEqual({ reason: 'failed' })
    expect(print).not.toHaveBeenCalled()
  })

  describe('Optionen, mit denen Minimap Sessions startet (agent-inbox/62)', () => {
    it.each([
      'claude-autopilot/konto',
      'claude-autopilot/start-server',
      'claude-autopilot/start-werkzeugsaetze',
      'claude-background/start',
      'claude-background/start-server',
      'claude-background/start-erweiterung',
      'claude-background/start-studio',
      'claude-background/start-werte',
      'claude-background/modus-acceptEdits',
      'claude-background/modus-dontAsk',
      'claude-terminal/start',
      'claude-terminal/modus-auto'
    ])('%s: antwortet, ohne eigene Schalter dazu', async (recording) => {
      await save({ respawnFlags: savedFlags(recording) })
      expect(await adapter().resumable(sessionId, attachId, cwd)).toEqual({ value: true })
      expect(await adapter().resume(sessionId, attachId, cwd, answer, async () => true)).toHaveProperty('value')
      expect(print.mock.calls.at(-1)?.[0]).toEqual(['--bg', '--resume', sessionId, '--', answer])
    })

    it('prüft schon vor dem Anhalten, auch solange die Session noch läuft', async () => {
      for (const state of ['blocked', 'done', 'working']) {
        await save({ state, pid: 7, status: 'idle' })
        expect(await adapter().resumable(sessionId, attachId, cwd)).toEqual({ value: true })
      }
      expect(print).not.toHaveBeenCalled()
    })

    it.each([
      ['claude-background/modus-bypassPermissions', []],
      ['claude-terminal/hinweis', []],
      ['claude-background/start', ['--permission-mode', 'bypassPermissions']],
      ['claude-background/start', ['--settings', '{"permissions":{"defaultMode":"bypassPermissions"}}']]
    ])('setzt „Alles erlauben“ nie ohne Nutzer fort: %s %j', async (recording, more) => {
      await save({ respawnFlags: [...savedFlags(recording), ...more] })
      expect(await adapter().resumable(sessionId, attachId, cwd)).toEqual({ reason: 'session-bypass' })
      expect(await adapter().resume(sessionId, attachId, cwd, answer, async () => true)).toEqual({
        reason: 'session-bypass'
      })
      expect(print.mock.calls.some(([args]) => args.includes('--bg'))).toBe(false)
    })

    it('ohne gespeicherten Modus zählt die Vorgabe aus den Einstellungen des Nutzers', async () => {
      const turns = (mode?: string) => adapter(async () => ({ permissionMode: mode }))
      await save()
      expect(await turns('bypassPermissions').resumable(sessionId, attachId, cwd)).toEqual({ reason: 'session-bypass' })
      expect(await turns('acceptEdits').resumable(sessionId, attachId, cwd)).toEqual({ value: true })
      await save({ respawnFlags: savedFlags('claude-autopilot/start-server') })
      expect(await turns('bypassPermissions').resumable(sessionId, attachId, cwd)).toEqual({ value: true })
    })
  })

  describe('Frist (agent-inbox/62)', () => {
    afterEach(() => void vi.useRealTimers())

    it('beginnt nach der Prüfung: Auch nach 16 s Prüfung geht die Antwort hinaus', async () => {
      await save()
      vi.useFakeTimers({ toFake: ['Date'] })
      const slow = async () => {
        vi.setSystemTime(Date.now() + 16_000)
        return true
      }
      expect(await adapter().resume(sessionId, attachId, cwd, answer, slow)).toHaveProperty('value')
    })
  })

  it('sendet keine Antwort, wenn der Stopp zwischenzeitlich aufgehoben wurde', async () => {
    await save()
    expect(await adapter().resume(sessionId, attachId, cwd, answer, async () => false)).toEqual({ reason: 'failed' })
    expect(print.mock.calls.some(([args]) => args.includes('--bg'))).toBe(false)
  })
})

it('gibt einen Grund des Startdiensts weiter, statt nur „nicht verfügbar“ (cli-aufrufe/53)', async () => {
  const calls = cliCallsOn({ printClaude: vi.fn() }, (path) =>
    path === 'claude.background-answer' ? { extra: ['--resume'] } : {}
  )
  const turns = createBackgroundTurns(calls, { available: async () => true, permissions: async () => ({}) })
  expect(await turns.stop(attachId, tmpdir())).toEqual({ reason: 'flag-locked' })
})

describe('Ein Aufruf über der Frist (agent-inbox/62)', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('wird nicht beendet, denn die Nachricht kann angekommen sein; das Ergebnis bleibt offen', async () => {
    const seen: { deadline: number; signal: AbortSignal }[] = []
    const print = vi.fn<NonNullable<ClaudeProcess['printClaude']>>(async (args, options, stdout) => {
      if (!args.includes('--bg')) {
        stdout(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }))
        return { exitCode: 0, stderr: '' }
      }
      seen.push(options)
      return new Promise(() => undefined)
    })
    const policy = {
      available: async () => true,
      permissions: async () => ({}),
      savedBackgroundOptions: async () => ({ value: { stopped: true } })
    }
    const turns = createBackgroundTurns(cliCallsOn({ printClaude: print }), policy)
    const settled = vi.fn()
    void turns.resume(sessionId, attachId, tmpdir(), answer, async () => true).then(settled)
    await vi.advanceTimersByTimeAsync(59_000)
    expect(settled).not.toHaveBeenCalled()
    const start = Date.now()
    await vi.advanceTimersByTimeAsync(2_000)
    expect(settled).toHaveBeenCalledExactlyOnceWith({ reason: 'unclear' })
    expect(seen).toHaveLength(1)
    expect(seen[0]?.signal.aborted).toBe(false)
    expect(seen[0]?.deadline).toBeGreaterThan(start + 60 * 60_000)
  })
})
