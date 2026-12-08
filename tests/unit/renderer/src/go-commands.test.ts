import { describe, expect, it } from 'vitest'
import type { Session } from '../../../../src/shared/session'
import { nextNeedingYou, planGo, type GoState } from '../../../../src/renderer/src/go-commands'

const session = (id: string, status: Session['status'] = 'free', location: Session['location'] = 'app'): Session => ({
  id, cwd: '/umgebung', lastActivity: 0, archived: false, location, status, title: `Titel ${id}`
})
const canOpen = (candidate: Session): boolean => candidate.location !== undefined

const state = (more: Partial<GoState> = {}): GoState => ({
  dialogOpen: false,
  searchOpen: false,
  renameId: undefined,
  activeId: 'a',
  readingId: undefined,
  previewPath: undefined,
  sessions: [],
  currentId: undefined,
  canOpen,
  ...more
})

describe('Gehe zu: Befehle aus dem Menü und über Kürzel', () => {
  it('„Zurück zu den Sessions“, „Features“ und „Session wechseln“ führen aus, was ihr Name sagt', () => {
    expect(planGo('backToGrid', state())).toEqual({ do: 'backToGrid' })
    expect(planGo('features', state())).toEqual({ do: 'features' })
    expect(planGo('explorer', state())).toEqual({ do: 'sidebarTab', tab: 'explorer' })
    expect(planGo('sessions', state())).toEqual({ do: 'sidebarTab', tab: 'sessions' })
  })

  it('ein Dialog, die Suche oder das Umbenennen behält die Tastatur: nichts geschieht', () => {
    for (const command of ['backToGrid', 'features', 'explorer', 'sessions', 'nextNeedsYou', 'openBeside'] as const) {
      expect(planGo(command, state({ dialogOpen: true }))).toEqual({ do: 'nothing' })
      expect(planGo(command, state({ searchOpen: true }))).toEqual({ do: 'nothing' })
      expect(planGo(command, state({ renameId: 'a' }))).toEqual({ do: 'nothing' })
    }
  })

  describe('Daneben öffnen', () => {
    it('öffnet das Popup, sobald eine Session, die Leseansicht oder eine Datei zu sehen ist', () => {
      expect(planGo('openBeside', state({ activeId: 'a' }))).toEqual({ do: 'openPicker' })
      expect(planGo('openBeside', state({ activeId: undefined, readingId: 'a' }))).toEqual({ do: 'openPicker' })
      expect(planGo('openBeside', state({ activeId: undefined, previewPath: 'README.md' }))).toEqual({ do: 'openPicker' })
    })

    it('im Raster sagt ein Hinweis, was fehlt', () => {
      expect(planGo('openBeside', state({ activeId: undefined }))).toEqual({
        do: 'notice',
        notice: 'besideNeedsContent'
      })
    })
  })

  describe('Nächste Session, die dich braucht', () => {
    const sessions = [session('a', 'needs-you'), session('b', 'free'), session('c', 'needs-you'), session('d', 'needs-you')]

    it('nimmt reihum die nächste wartende Session in der Folge des Rasters', () => {
      expect(nextNeedingYou(sessions, undefined, canOpen)?.id).toBe('a')
      expect(nextNeedingYou(sessions, 'a', canOpen)?.id).toBe('c')
      expect(nextNeedingYou(sessions, 'c', canOpen)?.id).toBe('d')
      expect(nextNeedingYou(sessions, 'd', canOpen)?.id).toBe('a')
      // Eine Session, die nicht wartet, ist nur der Ausgangspunkt, nicht Teil der Runde.
      expect(nextNeedingYou(sessions, 'b', canOpen)?.id).toBe('a')
    })

    it('überspringt Sessions, deren Ort noch unbekannt ist', () => {
      const unknown = [{ ...session('a', 'needs-you'), location: undefined }, session('c', 'needs-you')]
      expect(nextNeedingYou(unknown, undefined, canOpen)?.id).toBe('c')
    })

    it('ist es nur die eine, die schon zu sehen ist, oder wartet keine, gibt es keine nächste', () => {
      expect(nextNeedingYou([session('a', 'needs-you')], 'a', canOpen)).toBeUndefined()
      expect(nextNeedingYou([session('a'), session('b', 'running')], undefined, canOpen)).toBeUndefined()
      expect(nextNeedingYou([], undefined, canOpen)).toBeUndefined()
    })

    it('öffnet die Session, oder ein Hinweis sagt, dass keine wartet', () => {
      expect(planGo('nextNeedsYou', state({ sessions, currentId: 'a' }))).toEqual({
        do: 'openSession',
        session: sessions[2]
      })
      expect(planGo('nextNeedsYou', state({ sessions: [session('a')] }))).toEqual({
        do: 'notice',
        notice: 'noneNeedsYou'
      })
    })
  })
})
