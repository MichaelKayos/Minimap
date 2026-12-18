import { spawn, spawnSync } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { unixProcesses, macSmokeProfile, runUnixSmoke } from '../../../scripts/lib/unix-smoke.mjs'

vi.mock('node:child_process', async (original) => ({
  ...(await original<object>()),
  spawn: vi.fn(() => {
    const child = Object.assign(new EventEmitter(), { pid: 101, exitCode: 0, signalCode: null })
    queueMicrotask(() => child.emit('spawn'))
    return child
  }),
  execFileSync: () => '  102  101 /opt/Minimap Helper'
}))
vi.mock('../../../scripts/lib/fuses.mjs', () => ({ fuseProblems: () => [] }))
vi.mock('../../../scripts/lib/devtools.mjs', () => ({ until: async (probe: () => unknown) => probe() }))

// Die Vorprüfung darf den Testläufer nicht mit process.exit beenden.
vi.mock('../../../scripts/lib/smoke.mjs', async (original) => ({
  ...(await original<object>()),
  attachAndClose: async () => undefined,
  fail(message: string) {
    throw new Error(message)
  }
}))

describe('Vor dem Start des Unix-Pakets (infrastructure/11)', () => {
  it('nennt für ein fehlendes Paket den passenden Baubefehl', async () => {
    const missing = join(process.execPath, 'fehlt')
    await expect(runUnixSmoke(missing, false, 'darwin')).rejects.toThrow('npm run build:mac')
    await expect(runUnixSmoke(missing, false, 'linux')).rejects.toThrow('npm run build:linux')
  })

  it('weist ein vorhandenes Programm für ein anderes System vor der Fuse-Prüfung zurück', async () => {
    const platform = process.platform === 'darwin' ? 'linux' : 'darwin'
    await expect(runUnixSmoke(process.execPath, false, platform)).rejects.toThrow(
      platform === 'darwin' ? 'Der Starttest braucht macOS.' : 'Der Starttest braucht Linux.'
    )
  })
})

it('meldet den Restprozess aus ps, ohne seiner inzwischen neu vergebenen PID ein Signal zu schicken', async ({
  onTestFinished
}) => {
  const kill = vi.fn()
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  onTestFinished(() => {
    vi.unstubAllGlobals()
    error.mockRestore()
  })
  vi.stubGlobal('process', {
    ...process,
    platform: 'linux',
    kill,
    exit(code: number) {
      throw new Error(`Exit ${code}`)
    }
  })
  await expect(runUnixSmoke(process.execPath, false, 'linux')).rejects.toThrow('Exit 1')
  expect(error).toHaveBeenCalledWith(expect.stringContaining('/opt/Minimap (102)'))
  expect(kill).not.toHaveBeenCalled()
})

it('startet unter Linux das AppImage und prüft das Programm darin (release-workflow/02)', async ({
  onTestFinished
}) => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  onTestFinished(() => {
    vi.unstubAllGlobals()
    error.mockRestore()
  })
  vi.stubGlobal('process', {
    ...process,
    platform: 'linux',
    exit(code: number) {
      throw new Error(`Exit ${code}`)
    }
  })
  vi.mocked(spawn).mockClear()
  await expect(runUnixSmoke(process.execPath, false, 'linux', '/x/Minimap.AppImage')).rejects.toThrow('Exit')
  expect(vi.mocked(spawn).mock.calls[0]?.[0]).toBe('/x/Minimap.AppImage')
})

describe('Starttest des macOS-Pakets (infrastructure/11)', () => {
  it('öffnet nur das Testprojekt und findet das nachgebaute claude auch nach dem Login', ({ onTestFinished }) => {
    const work = mkdtempSync(join(tmpdir(), 'minimap smoke-'))
    onTestFinished(() => rmSync(work, { recursive: true, force: true }))
    const { env, profile, project } = macSmokeProfile(work, true)
    expect(env.HOME).toBe(join(work, 'home'))
    expect(env.ZDOTDIR).toBe(env.HOME)
    expect(env.CFFIXED_USER_HOME).toBe(env.HOME)
    expect(env.CLAUDE_CONFIG_DIR).toBe(join(work, 'claude-home'))
    expect(env.PATH).toBe(`${join(work, 'bin')}:/usr/bin:/bin:/usr/sbin:/sbin`)
    expect(env).not.toHaveProperty('NODE_OPTIONS')
    expect(readFileSync(join(env.HOME, '.zshenv'), 'utf8')).toContain('unsetopt GLOBAL_RCS')
    expect(JSON.parse(readFileSync(join(profile, 'environments.json'), 'utf8'))).toEqual([
      { path: project, openedAt: expect.any(Number) }
    ])
    expect(JSON.parse(readFileSync(join(profile, 'settings.json'), 'utf8'))).toMatchObject({ closeButton: 'quit' })
    const fake = join(work, 'bin', 'claude')
    const agents = spawnSync(process.execPath, [fake, 'agents'], { encoding: 'utf8' })
    expect(JSON.parse(agents.stdout)).toMatchObject([{ cwd: project }])
    const attach = spawnSync(process.execPath, [fake, 'attach'], { encoding: 'utf8', timeout: 5000 })
    expect(attach.status).toBe(1)
    expect(attach.stdout).toBe('')
  })

  it('zählt nur die eigene Prozessgruppe und abgelöste Helfer des Testordners', () => {
    const ps = [
      '  101  101 /tmp/Minimap.app/Contents/MacOS/Minimap --user-data-dir=/tmp/test 1/Profil',
      '  102  101 /tmp/Minimap.app/Contents/Frameworks/Minimap Helper',
      `  103  103 ${process.execPath} /tmp/test 1/bin/claude attach`,
      '  104  104 /tmp/Minimap.app/Contents/MacOS/Minimap --user-data-dir=/tmp/test 10/Profil',
      '  105  105 /usr/local/bin/node /tmp/test 10/bin/claude attach',
      '  106  106 /Applications/Minimap.app/Contents/MacOS/Minimap',
      '  107  107 /bin/echo /tmp/test 1/bin/claude attach',
      '  108  108 /bin/echo --user-data-dir=/tmp/test 1/Profil',
      '  109  109 /tmp/test 1/bin/claude attach'
    ].join('\n')
    expect(unixProcesses(ps, 101, '/tmp/test 1').map(({ pid }) => pid)).toEqual([101, 102, 103, 109])
  })
})
