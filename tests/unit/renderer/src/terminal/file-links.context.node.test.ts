import { describe, expect, it } from 'vitest'
import { fileLinkContext } from '@src/renderer/src/terminal/file-links'

describe('fileLinkContext: wogegen Dateipfade im Terminal gelten (infrastructure/27)', () => {
  const state = { fullscreen: true, root: '/projekt', cwd: '/projekt/app', platform: 'posix' as const }

  it('im Vollbild mit Ordner der Umgebung relativ zu ihm und zum Arbeitsordner', () => {
    expect(fileLinkContext(state)).toEqual({ root: '/projekt', cwd: '/projekt/app', platform: 'posix' })
  })

  it('in der Kachel oder ohne Umgebung keine Links', () => {
    expect(fileLinkContext({ ...state, fullscreen: false })).toBeUndefined()
    expect(fileLinkContext({ ...state, root: undefined })).toBeUndefined()
    expect(fileLinkContext({ ...state, root: '' })).toBeUndefined()
  })
})
