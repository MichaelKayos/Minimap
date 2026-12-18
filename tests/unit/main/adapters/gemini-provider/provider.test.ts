import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { geminiProvider } from '@src/main/adapters/gemini-provider'
import type { HostPlatform } from '@src/main/ports/host-platform'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { sid } from '@tests/fakes/session-id'

function fakePlatform(): Pick<HostPlatform, 'id' | 'shellVariables'> {
  return {
    id: 'darwin',
    shellVariables: vi.fn(async () => ({}))
  }
}

describe('geminiProvider', () => {
  const tempDirs: string[] = []

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
  })

  it('registriert Gemini mit direktem Terminal, Modellangebot, Verlauf und Turns', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'minimap-agy-provider-'))
    tempDirs.push(dir)

    const sessionId = sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b')
    const settingsPath = join(dir, 'settings.json')
    const originalSettings = JSON.stringify({ theme: 'dark', untouched: true })
    await writeFile(settingsPath, originalSettings)

    await writeFile(
      join(dir, 'history.jsonl'),
      JSON.stringify({
        display: 'Erste Nachricht',
        timestamp: 1797254672234,
        workspace: '/Users/dev/Projekte/App',
        conversationId: sessionId
      })
    )

    const logsDir = join(dir, 'brain', sessionId, '.system_generated', 'logs')
    await mkdir(logsDir, { recursive: true })
    await writeFile(
      join(logsDir, 'transcript.jsonl'),
      JSON.stringify({
        type: 'USER_INPUT',
        content: '<USER_REQUEST>Erste Nachricht</USER_REQUEST>'
      })
    )

    const watcher = fakeFileWatcher()
    const provider = geminiProvider(fakePlatform(), watcher, {
      dataDir: () => dir,
      findBinary: async () => '/opt/homebrew/bin/agy',
      run: async (_bin, args) => {
        if (args[0] === 'login') return { ok: true, stdout: 'Signed in\n', stderr: '', exitCode: 0 }
        if (args[0] === 'models')
          return { ok: true, stdout: 'gemini-4-neon-high  Gemini 4 Neon (High)\n', stderr: '', exitCode: 0 }
        if (args[0] === '--version') return { ok: true, stdout: '1.5.30\n', stderr: '', exitCode: 0 }
        if (args[0] === 'conversations') return { ok: true, stdout: '', stderr: '', exitCode: 0 }
        return { ok: true, stdout: '', stderr: '', exitCode: 0 }
      }
    })

    expect(provider.instanceId).toBe('gemini')
    await expect(provider.authStatus()).resolves.toBe('signed-in')
    await expect(provider.terminal.availability()).resolves.toMatchObject({
      value: { models: [{ id: 'gemini-4-neon-high' }] }
    })
    expect(provider.terminal.strategy).toBe('direct')
    const cwd = absolutePath('/work')
    const launch = await provider.terminal.launch(
      cwd,
      { model: 'gemini-4-neon-high', effort: 'high', mode: 'plan' },
      'Auftrag',
      { MINIMAP_WORKTREE: '/work' }
    )
    expect(launch).toMatchObject({
      value: {
        args: ['--model', 'gemini-4-neon-high', '--mode', 'plan', '--effort', 'high', '-i', 'Auftrag'],
        env: { MINIMAP_WORKTREE: '/work' }
      }
    })
    expect(await provider.terminal.launch(cwd, { effort: 'invalid' }, undefined, undefined)).toEqual({
      reason: 'unavailable'
    })

    const listed = await provider.catalogue.listSessions()
    expect(listed.ok).toBe(true)
    if (listed.ok) {
      expect(listed.value).toHaveLength(1)
      expect(listed.value[0]?.providerId).toBe('gemini')
    }

    const index = await provider.catalogue.metadata.watchTranscripts(() => {})
    const history = await provider.catalogue.historyOf(index, sessionId)
    expect(history).toEqual({
      ok: true,
      value: [{ kind: 'message', role: 'user', text: 'Erste Nachricht' }]
    })
    index.close()

    await expect(provider.catalogue.probes.version()).resolves.toBe('1.5.30')

    // Zurückhaltung: renameSession / archiveSession und alle Lesezugriffe verändern settings.json niemals
    await provider.catalogue.metadata.renameSession(sessionId, 'Neuer Titel', '/Users/dev/Projekte/App')
    await provider.catalogue.metadata.archiveSession(sessionId, '/Users/dev/Projekte/App')
    const afterSettings = await readFile(settingsPath, 'utf8')
    expect(afterSettings).toBe(originalSettings)
  })
})
