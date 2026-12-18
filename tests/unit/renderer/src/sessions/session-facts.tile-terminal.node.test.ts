import { describe, expect, it } from 'vitest'
import type { SessionId } from '@src/shared/brands'
import { openable, tileTerminal } from '@src/renderer/src/sessions/session-facts'
import { attachBuild, fail, finish, startBuild, type Build } from '@src/renderer/src/sessions/start-steps'

const id = 's1' as SessionId

function terminals(
  options: { open?: boolean; build?: Build; start?: Build; startFailed?: boolean; queued?: boolean } = {}
) {
  return {
    openIds: options.open ? [id] : [],
    builds: new Map(options.build ? [[id, options.build]] : []),
    newSession: options.start
      ? { build: options.start, failure: options.startFailed ? 'kaputt' : undefined }
      : undefined,
    waitsForTurn: () => options.queued ?? false
  }
}

describe('Das Terminal auf der Kachel (infrastructure/27)', () => {
  it('die startende Kachel hat den Aufbau des Starts und eine Fläche, die ihn zeigt', () => {
    const start = startBuild(0)
    const tile = tileTerminal('', true, terminals({ start }))
    expect(tile).toMatchObject({ hasTerminal: false, hasSurface: true, build: start, starting: true, failed: false })
    expect(tile.surface).toEqual({ text: expect.any(String), retry: false })
  })

  it('ein gescheiterter Start heißt gescheitert; mit Aufbau bietet die Fläche „Erneut versuchen“', () => {
    const tile = tileTerminal('', true, terminals({ start: fail(startBuild(0), 'kaputt', 5), startFailed: true }))
    expect(tile.failed).toBe(true)
    expect(tile.surface?.retry).toBe(true)
  })

  it('eine Session mit Terminal nimmt ihren eigenen Aufbau; ohne Terminal hat sie keine Fläche', () => {
    const tile = tileTerminal(id, false, terminals({ open: true, build: attachBuild(0), start: startBuild(0) }))
    expect(tile.hasTerminal).toBe(true)
    expect(tile.starting).toBe(false)
    expect(tile.surface?.retry).toBe(false)
    expect(tileTerminal(id, false, terminals({ open: true, build: finish(attachBuild(0), 9) })).surface).toBeUndefined()
    expect(tileTerminal(id, false, terminals()).hasSurface).toBe(false)
  })

  it('wartet das Terminal auf seine Reihe, sagt die Fläche das statt des Schritts', () => {
    const queued = tileTerminal(id, false, terminals({ open: true, queued: true }))
    const waiting = tileTerminal(id, false, terminals({ open: true }))
    expect(queued.surface?.text).not.toBe(waiting.surface?.text)
  })
})

describe('Welche Session aufgeht (infrastructure/27)', () => {
  it('mit bekanntem Ort oder mit angehängtem Terminal, sonst nicht', () => {
    expect(openable({ id, location: 'app' }, [])).toBe(true)
    expect(openable({ id, location: undefined }, [id])).toBe(true)
    expect(openable({ id, location: undefined }, [])).toBe(false)
  })
})
