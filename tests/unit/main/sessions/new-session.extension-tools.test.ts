/**
 * Start mit Werkzeugsätzen (erweiterungen/17, Q35; `session-tools`, erweiterungen/32): Der Kern fragt jeden Anbieter
 * der Fähigkeit; hier eine Probe, die wie die Erweiterungs-Entwicklung nur einer Session, die eine Erweiterung baut,
 * den Server „extensions“ gibt. Test am Aufrufbau.
 */
import { describe, expect, it, vi } from 'vitest'
import type { ImplOf } from '@src/shared/capabilities'
import { EXTENSION_ALLOWED_TOOLS } from '@src/shared/extension-tools/tools'
import { STUDIO_ALLOWED_TOOLS } from '@src/shared/studio/studio-tool'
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
  const start = vi.fn<ImplOf<'session-tools', 'main'>['start']>(async ({ start }) => ({
    value:
      start.extension && !start.studio
        ? {
            server: 'extensions',
            config: '/daten/extension-tools/ext-1.json',
            allowedTools: [...EXTENSION_ALLOWED_TOOLS]
          }
        : undefined
  }))
  const none = async () => ({ value: undefined })
  // Wie das Studio (erweiterungen/36): nur für Starts aus dem Studio.
  const studio: ImplOf<'session-tools', 'main'>['start'] = async ({ start }) => ({
    value: start.studio
      ? { server: 'studio', config: '/daten/studio-tool/k.json', allowedTools: [...STUDIO_ALLOWED_TOOLS] }
      : undefined
  })
  // Wie `Capabilities.all` mit dem Studio und der Probe als Anbietern.
  const capabilities = {
    all: () => [
      { start: studio, bind: none, cancel: none, wake: none },
      { start, bind: none, cancel: none, wake: none }
    ]
  }
  const deps = { ...dependencies(runClaude, async () => session), sessionTools: capabilities }
  const launch = async (request: Parameters<typeof startNewSession>[2]) => {
    const owner = { ...fakePage(pageId()), isClosed: () => false } as Page
    const result = await startNewSession(deps, folder, request, owner)
    releaseNewSessionsOf(owner)
    return result
  }
  return { calls, provider: start, start: launch }
}

describe('Werkzeugsatz „extensions“ beim Start (erweiterungen/17)', () => {
  it('eine Session, die eine Erweiterung baut: --mcp-config nur mit den Werkzeugen von „extensions“', async () => {
    const { calls, provider, start } = started()
    expect(await start({ folder: '', extension: target, prompt: 'Baue die Erweiterung' })).toEqual({
      ok: true,
      sessionId: session
    })
    expect(provider).toHaveBeenCalledExactlyOnceWith({
      environment: folder,
      root: folder,
      start: { extension: target }
    })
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
      'mcp__extensions__events_since',
      '--',
      'Baue die Erweiterung'
    ])
  })

  it('andere Sessions bekommen den Server nicht: der Anbieter gibt nichts, kein MCP-Schalter', async () => {
    const { calls, start } = started()
    await start({ folder: '', prompt: 'Hallo du' })
    expect(calls[0]).toEqual(['--bg', '--', 'Hallo du'])
  })

  it('eine Session aus dem Studio bekommt nur dessen Server, nie beide', async () => {
    const { calls, start } = started()
    await start({ folder: '', studio: true, extension: target })
    expect(calls[0]?.join(' ')).toContain('mcp__studio__report_result')
    expect(calls[0]?.join(' ')).not.toContain('mcp__extensions__')
  })
})
