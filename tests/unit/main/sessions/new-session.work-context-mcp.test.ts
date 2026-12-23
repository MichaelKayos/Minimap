/** Start einer Claude-Terminal-Session mit Arbeitsstand-Zugang (M15, Ticket 69): Test am Aufrufbau. */
import { describe, expect, it, vi } from 'vitest'
import { fakePage } from '@tests/fakes/connection'
import { startNewSession } from '@src/main/sessions/new-session'
import { newSessionArguments } from '@src/shared/claude/claude-cli'
import { sid } from '@tests/fakes/session-id'
import { dependencies, folder, pageId, releaseNewSessionsOf } from './new-session-fakes'

const session = sid('bbbbbbbb-1111-4111-8111-111111111111')
const config = '/daten/work-context-mcp/wc-1.json'

function started(exitCode = 0) {
  const calls: string[][] = []
  const runClaude = vi.fn(async (args: readonly string[]) => {
    calls.push([...args])
    return exitCode === 0
      ? { stdout: 'backgrounded · abcd1234 · Arbeit\n', stderr: '', exitCode }
      : { stdout: '', stderr: 'Could not start the daemon.', exitCode }
  })
  const access = { config, bind: vi.fn(), cancel: vi.fn() }
  const workContextMcp = { start: vi.fn(async () => access) }
  // Wie das Studio: ein Werkzeugsatz nur für Starts aus dem Studio (erweiterungen/36).
  const studio = { server: 'studio', config: '/daten/studio-tool/k.json', allowedTools: ['mcp__studio__report_result'] }
  const none = async () => ({ value: undefined })
  const provider = {
    start: async ({ start }: { start: { studio?: boolean | undefined } }) => ({
      value: start.studio ? studio : undefined
    }),
    bind: none,
    cancel: none,
    wake: none
  }
  const deps = {
    ...dependencies(runClaude, async () => session),
    workContextMcp,
    sessionTools: { all: () => [provider] }
  }
  const run = async (request: Parameters<typeof startNewSession>[2]) => {
    const owner = fakePage(pageId())
    const result = await startNewSession(deps, folder, request, owner)
    releaseNewSessionsOf(owner)
    return result
  }
  return { calls, access, workContextMcp, run }
}

describe('Start mit Arbeitsstand-Zugang (Ticket 69)', () => {
  it('gibt nur beim gewählten ersten Start --mcp-config mit, ohne die Server des Nutzers abzuschalten; danach gebunden', async () => {
    const { calls, access, workContextMcp, run } = started()
    expect(await run({ folder: '', workContexts: true, prompt: 'Weiter so' })).toEqual({ ok: true, sessionId: session })
    expect(workContextMcp.start).toHaveBeenCalledExactlyOnceWith(folder, folder)
    expect(calls[0]).toEqual(['--bg', `--mcp-config=${config}`, '--', 'Weiter so'])
    expect(calls[0]).not.toContain('--strict-mcp-config')
    expect(access.bind).toHaveBeenCalledExactlyOnceWith(session)
    expect(access.cancel).not.toHaveBeenCalled()
  })

  it('ohne Wahl kein Token, keine Datei und kein Schalter', async () => {
    const { calls, workContextMcp, run } = started()
    await run({ folder: '', prompt: 'Hallo du' })
    expect(workContextMcp.start).not.toHaveBeenCalled()
    expect(calls[0]).toEqual(['--bg', '--', 'Hallo du'])
  })

  it('ein gescheiterter Start verwirft das Token und bindet nichts', async () => {
    const { access, run } = started(2)
    expect(await run({ folder: '', workContexts: true })).toMatchObject({ ok: false })
    expect(access.cancel).toHaveBeenCalledOnce()
    expect(access.bind).not.toHaveBeenCalled()
  })

  it('nicht für Starts aus dem Studio, beim Bau einer Erweiterung und für andere Anbieter', async () => {
    const { workContextMcp, run } = started()
    await run({ folder: '', workContexts: true, studio: true })
    // Wie das Studio startet sie nur mit ihrem eigenen Server (`--strict-mcp-config`, erweiterungen/17).
    await run({ folder: '', workContexts: true, extension: { id: 'zaehler', place: 'folder' } })
    await run({ folder: '', workContexts: true, providerId: 'gemini' })
    expect(workContextMcp.start).not.toHaveBeenCalled()
  })

  it('setzt den Schalter als ein Argument, auch für einen Pfad mit Leerzeichen', () => {
    expect(newSessionArguments({ folder: '', workContextConfig: 'C:/Users/A B/wc.json' })).toEqual([
      '--bg',
      '--mcp-config=C:/Users/A B/wc.json'
    ])
  })
})
