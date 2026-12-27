/**
 * Start einer Claude-Terminal-Session mit dem Server `minimap` (agenten-zugriff/27): Test am Aufrufbau. Terminal-Sessions bleiben
 * ohne Einschränkungen; der Server kommt nur als zusätzliche Datei hinzu.
 */
import { describe, expect, it, vi } from 'vitest'
import { fakePage } from '@tests/fakes/connection'
import { startNewSession } from '@src/main/sessions/new-session'
import { sid } from '@tests/fakes/session-id'
import { absolutePath } from '@src/shared/brands'
import { dependencies, folder, pageId, releaseNewSessionsOf } from './new-session-fakes'

const session = sid('cccccccc-1111-4111-8111-111111111111')
const config = absolutePath('/daten/studio-tool/session-1.json')

function started(exitCode = 0) {
  const calls: string[][] = []
  const runClaude = vi.fn(async (args: readonly string[]) => {
    calls.push([...args])
    return exitCode === 0
      ? { stdout: 'backgrounded · abcd1234 · Arbeit\n', stderr: '', exitCode }
      : { stdout: '', stderr: 'Could not start the daemon.', exitCode }
  })
  const handle = { config, bind: vi.fn(), cancel: vi.fn() }
  const sessionServerFiles = { start: vi.fn(async () => handle) }
  const studio = { config: absolutePath('/daten/studio-tool/k.json'), bind: vi.fn(), cancel: vi.fn() }
  const studioTool = { start: vi.fn(async () => studio) }
  const deps = { ...dependencies(runClaude, async () => session), sessionServerFiles, studioTool }
  const run = async (request: Parameters<typeof startNewSession>[2]) => {
    const owner = fakePage(pageId())
    const result = await startNewSession(deps, folder, request, owner)
    releaseNewSessionsOf(owner)
    return result
  }
  return { calls, handle, sessionServerFiles, run }
}

describe('Start im Terminal mit dem Server minimap', () => {
  it('nur die zusätzliche Datei, keine Einschränkung; danach gebunden', async () => {
    const { calls, handle, sessionServerFiles, run } = started()
    expect(await run({ folder: '', prompt: 'Weiter so' })).toEqual({ ok: true, sessionId: session })
    expect(sessionServerFiles.start).toHaveBeenCalledExactlyOnceWith(folder)
    expect(calls[0]).toEqual(['--bg', `--mcp-config=${config}`, '--', 'Weiter so'])
    expect(handle.bind).toHaveBeenCalledExactlyOnceWith(session)
    expect(handle.cancel).not.toHaveBeenCalled()
  })

  it('ein gescheiterter Start verwirft das Token (die Datei bleibt ohne Server) und bindet nichts', async () => {
    const { handle, run } = started(2)
    expect(await run({ folder: '' })).toMatchObject({ ok: false })
    expect(handle.cancel).toHaveBeenCalledOnce()
    expect(handle.bind).not.toHaveBeenCalled()
  })

  it('nicht für Starts aus dem Studio, beim Bau einer Erweiterung und für andere Anbieter', async () => {
    const { sessionServerFiles, run } = started()
    await run({ folder: '', studio: true })
    await run({ folder: '', extension: { id: 'zaehler', place: 'folder' } })
    await run({ folder: '', providerId: 'gemini' })
    expect(sessionServerFiles.start).not.toHaveBeenCalled()
  })
})
