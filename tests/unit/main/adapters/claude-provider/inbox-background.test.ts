import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInboxBackground } from '@src/main/adapters/claude-provider/inbox-background'
import { claudeTurnSettings } from '@src/main/adapters/claude-provider'
import { runClaudePrint } from '@src/main/adapters/platform/claude-print-process'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { attachIdFrom } from '@src/shared/claude/claude-cli'
import { sid } from '@tests/fakes/session-id'

const sessionId = sid('19f86d5c-9505-40a8-b0bd-ad153110bcac')
const attachId = attachIdFrom('19f86d5c')!
const answer = '--etwas\nAntwort mit & und Leerzeichen'
const savedFlags = [
  '--setting-sources',
  '',
  '--settings',
  JSON.stringify({ disableAllHooks: true }),
  '--strict-mcp-config',
  '--permission-mode',
  'dontAsk',
  '--permission-prompts',
  'none',
  '--tools',
  'Read,Glob,Grep'
]
const fakeCli = String.raw`
const args = process.argv.slice(1)
if (args.includes('auth')) {
  console.log(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }))
} else if (args[0] !== '--bg' || args.length !== 5 || args.at(-1) === 'KOPIE') {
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

  function adapter() {
    return createInboxBackground(
      print,
      claudeTurnSettings({ claudeDir: () => directory, managedSettingsDir: () => join(directory, 'managed') })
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
        respawnFlags: savedFlags,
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

  it.each([
    { job: { respawnFlags: undefined }, label: 'fehlenden Startoptionen' },
    { job: { respawnFlags: [...savedFlags, '--permission-mode', 'acceptEdits'] }, label: 'doppeltem Freigabemodus' },
    { job: { respawnFlags: [...savedFlags, '--plugin-dir', '/plugins'] }, label: 'Plugin-Verzeichnis' },
    { job: { respawnFlags: savedFlags.map((f) => f.replace('dontAsk', 'auto')) }, label: 'anderem Freigabemodus' },
    { job: { respawnFlags: savedFlags.map((f) => f.replace('true', 'false')) }, label: 'aktiven Hooks' },
    { job: { providerEnv: { ANTHROPIC_BASE_URL: 'https://example.invalid' } }, label: 'anderem Anbieter' },
    { job: { sessionId: '00000000-0000-4000-8000-000000000001' }, label: 'fremder Session-ID' },
    { job: { cwd: tmpdir() }, label: 'anderem Arbeitsordner' },
    { job: { state: 'working' }, label: 'laufender Session' }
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

  it('sendet keine Antwort, wenn der Stopp zwischenzeitlich aufgehoben wurde', async () => {
    await save()
    expect(await adapter().resume(sessionId, attachId, cwd, answer, async () => false)).toEqual({ reason: 'failed' })
    expect(print.mock.calls.some(([args]) => args.includes('--bg'))).toBe(false)
  })
})
