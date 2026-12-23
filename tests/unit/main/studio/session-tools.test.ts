/** Das Studio-Werkzeug als Anbieter von `session-tools` (erweiterungen/36, Entscheidung 4). */
import { describe, expect, it, vi } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { STUDIO_ALLOWED_TOOLS } from '@src/shared/studio/studio-tool'
import { studioSessionTools } from '@src/main/studio/session-tools'
import { sid } from '@tests/fakes/session-id'

const environment = '/projekt' as AbsolutePath
const root = '/projekt' as AbsolutePath
const session = sid('cccccccc-1111-4111-8111-111111111111')

function studio(made = true) {
  const opened = { config: '/daten/studio-tool/k.json' as AbsolutePath, bind: vi.fn(), cancel: vi.fn() }
  const tool = { start: vi.fn(async () => (made ? opened : undefined)), wake: vi.fn(async () => {}) }
  return { tool, opened, provider: studioSessionTools(tool) }
}

describe('Werkzeugsatz „studio“ (erweiterungen/36)', () => {
  it('ein Start aus dem Studio bekommt den Server „studio“ mit seinen Werkzeugen', async () => {
    const { tool, provider } = studio()
    expect(await provider.start({ environment, root, start: { studio: true } })).toEqual({
      value: { server: 'studio', config: '/daten/studio-tool/k.json', allowedTools: [...STUDIO_ALLOWED_TOOLS] }
    })
    expect(tool.start).toHaveBeenCalledExactlyOnceWith(environment, root)
  })

  it('jeder andere Start bleibt ohne und fragt das Werkzeug nicht', async () => {
    const { tool, provider } = studio()
    expect(
      await provider.start({ environment, root, start: { extension: { id: 'zaehler', place: 'folder' } } })
    ).toEqual({ value: undefined })
    expect(tool.start).not.toHaveBeenCalled()
  })

  it('ohne Werkzeug (kein MCP-Prozess in diesem Build) bleibt die Session auf dem Dateiweg', async () => {
    const { provider } = studio(false)
    expect(await provider.start({ environment, root, start: { studio: true } })).toEqual({ value: undefined })
  })

  it('bind und cancel finden den Start an seiner Datei, je einmal', async () => {
    const { opened, provider } = studio()
    await provider.start({ environment, root, start: { studio: true } })
    await provider.bind({ config: opened.config, sessionId: session })
    await provider.cancel({ config: opened.config })
    expect(opened.bind).toHaveBeenCalledExactlyOnceWith(session)
    expect(opened.cancel).not.toHaveBeenCalled()
    await provider.bind({ config: '/fremd.json', sessionId: session })
    expect(opened.bind).toHaveBeenCalledOnce()
  })

  it('cancel widerruft einen offenen Start', async () => {
    const { opened, provider } = studio()
    await provider.start({ environment, root, start: { studio: true } })
    await provider.cancel({ config: opened.config })
    expect(opened.cancel).toHaveBeenCalledOnce()
  })

  it('wake gibt der Session vor dem Fortsetzen ein neues Token', async () => {
    const { tool, provider } = studio()
    expect(await provider.wake({ sessionId: session })).toEqual({ value: undefined })
    expect(tool.wake).toHaveBeenCalledExactlyOnceWith(session)
  })
})
