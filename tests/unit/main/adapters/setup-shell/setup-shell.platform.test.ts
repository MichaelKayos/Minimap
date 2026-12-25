import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupEnvironment, setupShellOn, shellLaunch } from '@src/main/adapters/setup-shell/setup-shell'

const id = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux'
const node = `"${process.execPath}"`

describe('Shell der Vorbereitung je System (worktree-management/06)', () => {
  it('Windows: cmd.exe liest den Befehl unverändert', () => {
    expect(shellLaunch('win32', 'npm ci && echo "fertig"', 'C:\\Windows\\system32\\cmd.exe')).toEqual({
      file: 'C:\\Windows\\system32\\cmd.exe',
      args: ['/d', '/s', '/c', '"npm ci && echo "fertig""'],
      windowsVerbatimArguments: true,
      detached: false
    })
  })

  it('macOS und Linux: /bin/sh in eigener Prozessgruppe', () => {
    expect(shellLaunch('darwin', 'npm ci', undefined)).toEqual({
      file: '/bin/sh',
      args: ['-c', 'npm ci'],
      windowsVerbatimArguments: false,
      detached: true
    })
  })

  it('PATH der Login-Shell und die Variablen des Worktrees kommen dazu', () => {
    expect(setupEnvironment({ PATH: '/usr/bin', HOME: '/h' }, '/opt/bin:/usr/bin', { MINIMAP_WORKTREE: 'a' })).toEqual({
      PATH: '/opt/bin:/usr/bin',
      HOME: '/h',
      MINIMAP_WORKTREE: 'a'
    })
    expect(setupEnvironment({ PATH: '/usr/bin' }, undefined, {})).toEqual({ PATH: '/usr/bin' })
  })
})

describe('setupShellOn mit der echten Shell', () => {
  let cwd: string
  const platform = { id, shellVariables: vi.fn(async () => ({})) } as const
  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'minimap-setup-'))
  })
  afterEach(() => rm(cwd, { recursive: true, force: true }))

  it('streamt die Ausgabe und nennt den Exit-Code', async () => {
    const chunks: string[] = []
    const run = await setupShellOn(platform).run(`${node} -e "console.log(process.env.MINIMAP_WORKTREE)"`, {
      cwd,
      env: { MINIMAP_WORKTREE: 'wt-name' },
      timeoutMs: 20_000,
      output: (chunk) => chunks.push(chunk)
    })
    expect(run).toEqual({ exitCode: 0 })
    expect(chunks.join('')).toContain('wt-name')
  })

  it('gibt die Kennungen einer fremden Claude-Code-Session nicht weiter (security/12)', async () => {
    vi.stubEnv('CLAUDE_CODE_MESSAGING_TOKEN', 'fremdes-token')
    vi.stubEnv('ANTHROPIC_BASE_URL', 'https://gateway.example')
    const chunks: string[] = []
    const script = "console.log(process.env.CLAUDE_CODE_MESSAGING_TOKEN + ' ' + process.env.ANTHROPIC_BASE_URL)"
    await setupShellOn(platform).run(`${node} -e "${script}"`, {
      cwd,
      env: {},
      timeoutMs: 20_000,
      output: (chunk) => chunks.push(chunk)
    })
    vi.unstubAllEnvs()
    expect(chunks.join('').trim()).toBe('undefined https://gateway.example')
  })

  it('ein Exit-Code ungleich 0 ist ein Ergebnis', async () => {
    const run = await setupShellOn(platform).run('exit 3', { cwd, env: {}, timeoutMs: 20_000, output: () => {} })
    expect(run).toEqual({ exitCode: 3 })
  })

  it('beendet nach dem Zeitlimit', async () => {
    const run = await setupShellOn(platform).run(`${node} -e "setTimeout(() => {}, 20000)"`, {
      cwd,
      env: {},
      timeoutMs: 300,
      output: () => {}
    })
    expect(run).toEqual({ reason: 'timeout' })
  }, 30_000)

  it('bricht ab, auch vor dem Start', async () => {
    const controller = new AbortController()
    const running = setupShellOn(platform).run(`${node} -e "setTimeout(() => {}, 20000)"`, {
      cwd,
      env: {},
      timeoutMs: 20_000,
      signal: controller.signal,
      output: () => {}
    })
    setTimeout(() => controller.abort(), 200)
    expect(await running).toEqual({ reason: 'cancelled' })
    expect(
      await setupShellOn(platform).run('exit 0', {
        cwd,
        env: {},
        timeoutMs: 1000,
        signal: controller.signal,
        output: () => {}
      })
    ).toEqual({ reason: 'cancelled' })
  }, 30_000)
})

it('startet keine Shell nach Abbruch während der Anmeldung', async () => {
  const controller = new AbortController()
  const shell = setupShellOn({
    id: 'linux',
    shellVariables: async () => {
      controller.abort()
      return {}
    }
  })
  expect(
    await shell.run('exit 0', { cwd: tmpdir(), env: {}, timeoutMs: 2000, signal: controller.signal, output: () => {} })
  ).toEqual({ reason: 'cancelled' })
})

it('holt die letzte Freigabe erst nach Auflösung des Anmeldepfads ein', async () => {
  let allowed = true
  const shell = setupShellOn({
    id: 'linux',
    shellVariables: async () => {
      allowed = false
      return {}
    }
  })
  const canLaunch = vi.fn(async () => allowed)
  const result = await shell.run('exit 0', { cwd: tmpdir(), env: {}, timeoutMs: 1000, canLaunch, output: () => {} })
  expect(canLaunch).toHaveBeenCalledOnce()
  expect(result).toEqual({ reason: 'cancelled' })
})
