import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import { withoutForeignSession } from '@src/shared/cli-calls/foreign-session'
import { createLinuxPlatform } from '@src/main/adapters/platform/linux'
import { createMacPlatform } from '@src/main/adapters/platform/darwin'
import type { DirectRun, LoginShell } from '@src/main/adapters/platform/unix'
import { claudeEnvironment } from '@src/main/adapters/platform/win32-launch'
import { launchEnvironment } from '@src/shared/cli-calls/environment'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import { createGeminiCli } from '@src/main/adapters/gemini-provider/cli'
import { createGeminiDirectTerminal } from '@src/main/adapters/gemini-provider/interactive'
import { accountQuotas } from '@src/main/adapters/quota'
import { absolutePath } from '@src/shared/brands'
import { agyCalls } from '@tests/fakes/agy-calls'

// Die Kennungen einer fremden Claude-Code-Session (security/12) fehlen in jeder Umgebung, mit der Minimap `claude`
// startet; Anmeldung beim Anbieter und Minimaps eigene Variablen bleiben. Die Suite kann selbst in einer Session von
// Claude Code laufen, darum setzt jeder Test alle Namen ausdrücklich.

const FOREIGN = {
  CLAUDECODE: '1',
  CLAUDE_CODE_ENTRYPOINT: 'cli',
  CLAUDE_CODE_SESSION_ID: 'fremde-session',
  CLAUDE_CODE_MESSAGING_SOCKET: '/tmp/fremd.sock',
  CLAUDE_CODE_MESSAGING_TOKEN: 'fremdes-token'
}
/** Anmeldung, Endpunkt und Proxy: Das alles braucht `claude` weiter. */
const KEPT = {
  ANTHROPIC_API_KEY: 'schluessel',
  ANTHROPIC_BASE_URL: 'https://gateway.example',
  CLAUDE_CONFIG_DIR: '/daten/claude',
  CLAUDE_CODE_USE_BEDROCK: '1',
  CLAUDE_CODE_OAUTH_TOKEN: 'anmeldung',
  HTTPS_PROXY: 'http://proxy.example:8080'
}
/** Was `withAgentEnvironment` beim Start dazugibt. */
const OWN = { MINIMAP_MCP_TOKEN: 'mm_test', MINIMAP_MCP_PORT: '47615' }

const ok = (stdout = '') => ({ stdout, stderr: '', exitCode: 0 })
const lines = (env: Record<string, string>, end: string) =>
  Object.entries(env)
    .map(([name, value]) => `${name}=${value}${end}`)
    .join('')

function expectClean(env: Record<string, string | undefined>, kept: Record<string, string> = KEPT): void {
  for (const name of Object.keys(FOREIGN)) expect(env, name).not.toHaveProperty(name)
  expect(env).toMatchObject(kept)
}

beforeEach(() => {
  for (const [name, value] of Object.entries({ ...FOREIGN, ...KEPT })) vi.stubEnv(name, value)
})
afterEach(() => vi.unstubAllEnvs())

it('die Mess-Skripte laden win32-launch.ts mit Node direkt, ohne Bundler', () => {
  const file = join(import.meta.dirname, '../../../../../src/main/adapters/platform/win32-launch.ts')
  const code = `import(${JSON.stringify(pathToFileURL(file).href)}).then((it) => console.log(typeof it.claudeEnvironment))`
  expect(execFileSync('node', ['-e', code], { encoding: 'utf8' }).trim()).toBe('function')
})

describe('Windows', () => {
  it('claudeEnvironment: aus der Umgebung der App, für Terminal, claude --bg und Pipes', () => {
    expectClean(claudeEnvironment())
  })

  it('in jeder Schreibweise der Namen', () => {
    const lower = Object.fromEntries(Object.entries(FOREIGN).map(([name, value]) => [name.toLowerCase(), value]))
    expect(Object.keys(claudeEnvironment({ ...lower, Path: 'C:\\bin' })).sort()).toEqual([
      'COLORTERM',
      'FORCE_HYPERLINK',
      'Path',
      'TERM'
    ])
  })
})

describe.each([
  ['macOS', (shell: LoginShell, direct: DirectRun) => createMacPlatform(shell, direct)],
  ['Linux', (shell: LoginShell, direct: DirectRun) => createLinuxPlatform(shell, direct, '/bin/bash')]
])('%s', (_name, create) => {
  const direct = vi.fn<DirectRun>(async () => ok())
  /** Eine Login-Shell, die alles Geerbte wieder ausgibt. */
  const shell: LoginShell = async () =>
    ok(`claude: command\n\0/opt/claude\n\0${lines({ ...FOREIGN, ...KEPT, TERM: 'screen' }, '\0')}`)

  it('direkt gestartet: claude --bg und Terminal ohne das, was die Login-Shell ausgab', async () => {
    const platform = create(shell, direct)
    await platform.runClaude(['--bg'], { env: OWN })
    const env = direct.mock.lastCall![2]
    expectClean(env, { ...KEPT, ...OWN, TERM: 'screen' })
    expectClean(platform.claudeTerminal(['attach', 'abc']).env, { ...KEPT, TERM: 'screen' })
  })

  it('gewähltes Programm, während die Login-Shell scheitert: Start, Terminal und Grundumgebung ohne sie', async () => {
    const platform = create(async () => Promise.reject(new Error('keine Shell')), direct)
    await platform.runClaude(['--bg'], { program: '/eigene/claude', env: OWN })
    expect(direct.mock.lastCall![0]).toBe('/eigene/claude')
    expectClean(direct.mock.lastCall![2], { ...KEPT, ...OWN })
    expectClean(platform.claudeTerminal(['attach', 'abc'], '/eigene/claude').env)
    expectClean((await platform.agentEnvironment(false)) ?? FOREIGN)
  })

  it('Terminal über die Login-Shell: Sie erbt die Kennungen nicht', () => {
    vi.stubEnv('TERM', 'screen')
    const terminal = create(shell, direct).claudeTerminal(['attach', 'abc'])
    expect(terminal.startMarker).not.toBeNull()
    expectClean(terminal.env, { ...KEPT, TERM: 'screen' })
  })
})

describe('Linux: die echte bash als Login-Shell', () => {
  skipAllIf(process.platform !== 'linux', 'nur unter Linux: startet die bash des Systems')
  let home: string
  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'minimap-fremd-'))
    vi.stubEnv('HOME', home)
  })
  afterEach(() => rmSync(home, { recursive: true, force: true }))

  /** Die Umgebung, die `claude` wirklich bekam: Es gibt sie mit `env` aus. */
  async function environmentOf(profile: string): Promise<Record<string, string>> {
    writeFileSync(join(home, '.bash_profile'), profile)
    const { stdout } = await createLinuxPlatform(undefined, undefined, '/bin/bash').runClaude(['--bg'], { env: OWN })
    return Object.fromEntries(
      stdout
        .split('\n')
        .filter((line) => line.includes('='))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)])
    )
  }

  it('claude als Funktion läuft in der Shell, ohne die Kennungen', async () => {
    expectClean(await environmentOf('claude() { env; }\n'), { ...KEPT, ...OWN })
  })

  it('claude als Programm startet direkt, auch wenn eine Startdatei eine Kennung setzt', async () => {
    writeFileSync(join(home, 'claude'), '#!/bin/sh\nenv\n')
    chmodSync(join(home, 'claude'), 0o755)
    const profile = `export PATH="${home}:/usr/bin:/bin"\nexport CLAUDE_CODE_SESSION_ID=aus-der-startdatei\n`
    expectClean(await environmentOf(profile), { ...KEPT, ...OWN })
  })
})

it('withoutForeignSession: auf jedem System in jeder Schreibweise', () => {
  const base = { claudecode: '1', CLAUDE_CODE_MESSAGING_TOKEN: 'x', PATH: '/bin' }
  expect(withoutForeignSession(base)).toEqual({ PATH: '/bin' })
})

it('die Proben von claude (--version, --help) erben sie nicht', () => {
  const env = launchEnvironment({ path: 'claude.probe', env: OWN }, process.env, false)
  expectClean(env, { CLAUDE_CONFIG_DIR: KEPT.CLAUDE_CONFIG_DIR, ...OWN })
})

describe('das Aufrufmodul lässt sie auf jedem Weg weg (ADR 0045)', () => {
  it.each(CLI_CALL_PATHS.map(({ id }) => id))('%s', (path) => {
    const lower = Object.fromEntries(Object.entries(FOREIGN).map(([name, value]) => [name.toLowerCase(), value]))
    const env = launchEnvironment({ path, env: OWN }, { ...process.env, ...lower }, false)
    expectClean(env, OWN)
    expect(Object.keys(env).filter((name) => name.toUpperCase() in FOREIGN)).toEqual([])
  })

  it('wer alles erbt, behält jede andere Variable', () => {
    expect(launchEnvironment({ path: 'codex.quota', env: {} }, { ...FOREIGN, ...KEPT, Path: 'bin' }, true)).toEqual({
      ...KEPT,
      Path: 'bin'
    })
  })
})

describe('agy und das Kontingent als echte Prozesse', () => {
  skipAllIf(process.platform === 'win32', 'das Ersatzprogramm ist ein Skript für /bin/sh')
  let folder: string
  let program: string
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-fremd-'))
    program = join(folder, 'agy')
    writeFileSync(program, `#!/bin/sh\nenv > "${join(folder, 'env.txt')}"\n`)
    chmodSync(program, 0o755)
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  /** Der Startdienst über einer Plattform, die alles Geerbte weitergibt. */
  const calls = () => agyCalls({ file: program, environment: { ...process.env }, id: 'linux' })
  /** Die Umgebung, die das Programm zuletzt bekam. */
  const received = () =>
    Object.fromEntries(
      readFileSync(join(folder, 'env.txt'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('='))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)])
    )

  it('das Terminal von agy', async () => {
    const direct = createGeminiDirectTerminal(calls(), () => folder, 'linux')
    const started = await direct.startCommand({ folder: '', prompt: 'x' }, absolutePath(folder), OWN)
    expectClean(started.ok ? started.value.env : FOREIGN, { ...KEPT, ...OWN })
  })

  it('die Probe von agy', async () => {
    await createGeminiCli(calls()).authStatus()
    expectClean(received())
  })

  it.each(['antigravity', 'codex'])('das Kontingent von %s', async (id) => {
    const quota = accountQuotas(calls()).find((one) => one.id === id)
    await quota?.read(new AbortController().signal).catch(() => [])
    expectClean(received())
  })
})
