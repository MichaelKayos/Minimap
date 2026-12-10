import { describe, expect, it } from 'vitest'
import { session } from '../../../builders'
import {
  canRename,
  listState,
  resumeView,
  stopBlockReason
} from '../../../../../src/renderer/src/sessions/session-actions'

describe('Grund, warum „Beenden“ gesperrt ist', () => {
  it('nennt den Grund der Option vor allem anderen', () => {
    expect(stopBlockReason({ blocked: 'Erst übernehmen.' }, true, 'Wird beendet …')).toBe('Erst übernehmen.')
  })

  it('sagt „wird beendet“, solange ein Beenden aussteht', () => {
    expect(stopBlockReason({}, true, 'Wird beendet …')).toBe('Wird beendet …')
  })

  it('ist frei ohne Grund', () => {
    expect(stopBlockReason({}, false, 'Wird beendet …')).toBeUndefined()
  })

  it('ist ohne Option und ohne Beenden frei', () => {
    expect(stopBlockReason(undefined, false, 'x')).toBeUndefined()
  })
})

describe('„Fortsetzen“', () => {
  it('steht bei einer Session, die nirgends läuft', () => {
    expect(resumeView(session({ location: 'nowhere' }), new Set())).toEqual({ shown: true, resuming: false })
  })

  it('steht nicht bei laufenden Sessions', () => {
    for (const location of ['app', 'terminal', 'background'] as const) {
      expect(resumeView(session({ location }), new Set()).shown).toBe(false)
    }
    expect(resumeView(session(), new Set()).shown).toBe(false)
  })

  it('bleibt während des Fortsetzens, auch wenn der Ort schon wechselt', () => {
    expect(resumeView(session({ id: 'a', location: 'app' }), new Set(['a']))).toEqual({ shown: true, resuming: true })
  })

  it('fehlt bei einer Session aus einem entfernten Worktree: nur lesbar (worktree-management/11)', () => {
    expect(resumeView(session({ location: 'nowhere', worktreeRemoved: true }), new Set()).shown).toBe(false)
  })

  it('fehlt ohne Session', () => {
    expect(resumeView(undefined, new Set(['a']))).toEqual({ shown: false, resuming: false })
  })
})

describe('Zustand einer Liste', () => {
  it('zeigt zuerst den Fehler, auch wenn schon Einträge da sind', () => {
    expect(listState(true, [session()])).toBe('failed')
    expect(listState(true, undefined)).toBe('failed')
  })

  it('lädt, solange es keine Liste gibt', () => {
    expect(listState(false, undefined)).toBe('loading')
  })

  it('ist leer bei einer leeren Liste', () => {
    expect(listState(false, [])).toBe('empty')
  })

  it('zeigt Einträge', () => {
    expect(listState(false, [session()])).toBe('items')
  })
})

describe('Umbenennen im Dialog', () => {
  const ok = { found: true, pending: false, blocked: undefined, cleanName: 'Neu' }

  it('geht mit Session, ohne Sperre und mit Namen', () => {
    expect(canRename(ok)).toBe(true)
  })

  it('geht nicht ohne Session, während des Umbenennens, bei Sperre oder leerem Namen', () => {
    expect(canRename({ ...ok, found: false })).toBe(false)
    expect(canRename({ ...ok, pending: true })).toBe(false)
    expect(canRename({ ...ok, blocked: 'Läuft im Terminal.' })).toBe(false)
    expect(canRename({ ...ok, cleanName: '' })).toBe(false)
  })
})
