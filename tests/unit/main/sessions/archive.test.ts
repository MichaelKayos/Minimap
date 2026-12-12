import { absolutePath } from '@src/shared/brands'
import { describe, expect, it, vi } from 'vitest'
import { archiveSession, type ArchiveDependencies } from '@src/main/sessions/archive'
import { sid, sids } from '@tests/fakes/session-id'

function deps(archive = vi.fn(async (_id: string, _dir: string) => {})) {
  const schedulePush = vi.fn((): void => {})
  const given: ArchiveDependencies = {
    sessionsOf: async () => [{ id: sid('neu'), cwd: '/projekt', replaces: sids('alt') }],
    archive,
    schedulePush
  }
  return Object.assign(given, { archive, schedulePush })
}

describe('Session archivieren', () => {
  it('archiviert über das SDK im Arbeitsordner der Session, auch unter früherer ID', async () => {
    const given = deps()
    expect(await archiveSession(given, absolutePath('/projekt'), sid('alt'))).toEqual({ ok: true })
    expect(given.archive).toHaveBeenCalledWith('neu', '/projekt')
    expect(given.schedulePush).toHaveBeenCalled()
  })

  it('meldet eine Session, die es im Ordner nicht gibt', async () => {
    const given = deps()
    const result = await archiveSession(given, absolutePath('/projekt'), sid('fremd'))
    expect(result.ok).toBe(false)
    expect(given.archive).not.toHaveBeenCalled()
  })

  it('gibt einen Fehler des SDK als Ergebnis zurück', async () => {
    const given = deps(
      vi.fn(async (_id: string, _dir: string): Promise<void> => {
        throw new Error('kaputt')
      })
    )
    const result = await archiveSession(given, absolutePath('/projekt'), sid('neu'))
    expect(result).toMatchObject({ ok: false })
  })
})
