/**
 * Start mit dem Werkzeugsatz „extensions“ (erweiterungen/17, Q35): Nur eine Session, die eine Erweiterung baut
 * (Vorlage „Neue Erweiterung“ oder Freigabe des Nutzers für diese Session), bekommt den Server. Test am Aufrufbau.
 */
import { describe, expect, it, vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { startNewSession } from '@src/main/sessions/new-session'
import { sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'
import { dependencies, folder, pageId, releaseNewSessionsOf } from './new-session-fakes'

const session = sid('bbbbbbbb-1111-4111-8111-111111111111')
const target = { id: 'zaehler', place: 'folder' } as const

function started() {
  const calls: string[][] = []
  const runClaude = vi.fn(async (args: readonly string[]) => {
    calls.push([...args])
    return { stdout: 'backgrounded · abcd1234 · Zähler\n', stderr: '', exitCode: 0 }
  })
  const extensionTools = { start: vi.fn(async () => ({ config: '/daten/extension-tools/ext-1.json' })) }
  const studioTool = {
    start: vi.fn(async () => ({ config: '/daten/studio-tool/k.json', bind: vi.fn(), cancel: vi.fn() }))
  }
  const deps = { ...dependencies(runClaude, async () => session), extensionTools, studioTool }
  const start = async (request: Parameters<typeof startNewSession>[2]) => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const result = await startNewSession(deps, folder, request, owner)
    releaseNewSessionsOf(owner)
    return result
  }
  return { calls, extensionTools, start }
}

describe('Werkzeugsatz „extensions“ beim Start (erweiterungen/17)', () => {
  it('eine Session, die eine Erweiterung baut: --mcp-config nur mit den Werkzeugen von „extensions“', async () => {
    const { calls, extensionTools, start } = started()
    expect(await start({ folder: '', extension: target, prompt: 'Baue die Erweiterung' })).toEqual({
      ok: true,
      sessionId: session
    })
    expect(extensionTools.start).toHaveBeenCalledExactlyOnceWith(folder, target)
    expect(calls[0]).toEqual([
      '--bg',
      '--mcp-config',
      '/daten/extension-tools/ext-1.json',
      '--strict-mcp-config',
      '--allowedTools',
      'mcp__extensions__scaffold_extension',
      'mcp__extensions__validate_manifest',
      'mcp__extensions__build_extension',
      'mcp__extensions__reload_extension',
      'mcp__extensions__extension_status',
      'mcp__extensions__describe_api',
      'mcp__extensions__list_events',
      '--',
      'Baue die Erweiterung'
    ])
  })

  it('andere Sessions bekommen den Server nicht: kein Grant, kein MCP-Schalter', async () => {
    const { calls, extensionTools, start } = started()
    await start({ folder: '', prompt: 'Hallo du' })
    expect(extensionTools.start).not.toHaveBeenCalled()
    expect(calls[0]).toEqual(['--bg', '--', 'Hallo du'])
  })

  it('eine Session aus dem Studio bekommt nur dessen Server, nie beide', async () => {
    const { calls, extensionTools, start } = started()
    await start({ folder: '', studio: true, extension: target })
    expect(extensionTools.start).not.toHaveBeenCalled()
    expect(calls[0]?.join(' ')).toContain('mcp__studio__report_result')
    expect(calls[0]?.join(' ')).not.toContain('mcp__extensions__')
  })
})
