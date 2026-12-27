/**
 * Start aus dem Studio mit dem Werkzeug `report_result` (design-studio/24, S4): Test am Aufrufbau. Das Studio ist ein
 * Anbieter von `session-tools` (erweiterungen/36); hier eine Probe in seiner Form, die Umsetzung prüft
 * `tests/unit/main/studio/session-tools.test.ts`.
 */
import { describe, expect, it, vi } from 'vitest'
import type { ImplOf } from '@src/shared/capabilities'
import { STUDIO_ALLOWED_TOOLS } from '@src/shared/studio/studio-tool'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { startNewSession } from '@src/main/sessions/new-session'
import { sid } from '@tests/fakes/session-id'
import { dependencies, folder, pageId, releaseNewSessionsOf } from './new-session-fakes'
import { fakePage } from '@tests/fakes/connection'

const session = sid('aaaaaaaa-1111-4111-8111-111111111111')

function started(exitCode = 0) {
  const calls: string[][] = []
  const runClaude = vi.fn(async (args: readonly string[]) => {
    calls.push([...args])
    return exitCode === 0
      ? { stdout: 'backgrounded · abcd1234 · Prototyp\n', stderr: '', exitCode }
      : { stdout: '', stderr: 'Could not start the daemon.', exitCode }
  })
  const config = '/daten/studio-tool/k.json'
  type Provider = ImplOf<'session-tools', 'main'>
  const tool = {
    start: vi.fn<Provider['start']>(async ({ start }) => ({
      value: start.studio ? { server: 'studio', config, allowedTools: [...STUDIO_ALLOWED_TOOLS] } : undefined
    })),
    bind: vi.fn<Provider['bind']>(async () => ({ value: undefined })),
    cancel: vi.fn<Provider['cancel']>(async () => ({ value: undefined })),
    wake: vi.fn<Provider['wake']>(async () => ({ value: undefined }))
  }
  const deps = { ...dependencies(runClaude, async () => session), sessionTools: { all: () => [tool] } }
  return { calls, tool, studioTool: tool, deps }
}

describe('Start aus dem Studio (design-studio/24)', () => {
  it('erster Start mit --mcp-config, --strict-mcp-config und nur den Werkzeugen von „studio“ (24, 20, Dev-Browser aus 61); danach gebunden', async () => {
    const { calls, tool, studioTool, deps } = started()
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const result = await startNewSession(deps, folder, { folder: '', studio: true, prompt: 'Baue den Prototyp' }, owner)
    releaseNewSessionsOf(owner)
    expect(result).toEqual({ ok: true, sessionId: session })
    expect(studioTool.start).toHaveBeenCalledExactlyOnceWith({
      environment: folder,
      root: folder,
      start: { studio: true }
    })
    expect(calls[0]).toEqual([
      '--bg',
      '--mcp-config',
      '/daten/studio-tool/k.json',
      '--strict-mcp-config',
      '--allowedTools',
      'mcp__studio__report_result',
      'mcp__studio__check_snapshot',
      'mcp__studio__check_expect',
      'mcp__studio__check_capture',
      'mcp__studio__check_open',
      'mcp__studio__check_click',
      'mcp__studio__check_fill',
      'mcp__studio__check_select',
      'mcp__studio__check_scroll',
      'mcp__studio__dev_resize',
      'mcp__studio__dev_refresh',
      'mcp__studio__open_dev_browser',
      'mcp__studio__dev_status',
      'mcp__studio__dev_close',
      'mcp__studio__dev_feedback',
      '--',
      'Baue den Prototyp'
    ])
    expect(tool.bind).toHaveBeenCalledExactlyOnceWith({ config: '/daten/studio-tool/k.json', sessionId: session })
    expect(tool.cancel).not.toHaveBeenCalled()
  })

  it('ein gescheiterter Start widerruft das Token und lässt nichts gebunden', async () => {
    const { tool, deps } = started(2)
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const result = await startNewSession(deps, folder, { folder: '', studio: true }, owner)
    releaseNewSessionsOf(owner)
    expect(result).toMatchObject({ ok: false })
    expect(tool.cancel).toHaveBeenCalledOnce()
    expect(tool.bind).not.toHaveBeenCalled()
  })

  it('andere Starts fragen das Studio ohne `studio` und bleiben ohne Werkzeug und ohne Schalter (Dateiweg, Q15)', async () => {
    const { calls, studioTool, deps } = started()
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    await startNewSession(deps, folder, { folder: '', prompt: 'Hallo du' }, owner)
    releaseNewSessionsOf(owner)
    expect(studioTool.start).toHaveBeenCalledExactlyOnceWith({ environment: folder, root: folder, start: {} })
    expect(calls[0]).toEqual(['--bg', '--', 'Hallo du'])
  })
})
