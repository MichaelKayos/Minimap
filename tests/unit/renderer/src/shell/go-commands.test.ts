import { describe, expect, it } from 'vitest'
import type { Session } from '../../../../../src/shared/session'
import { nextNeedingYou, planGo, type GoState } from '../../../../../src/renderer/src/shell/go-commands'

const session = (id: string, status: Session['status'] = 'free', location: Session['location'] = 'app'): Session => ({
  id,
  cwd: '/umgebung',
  lastActivity: 0,
  archived: false,
  location,
  status,
  title: `Titel ${id}`
})
const canOpen = (candidate: Session): boolean => candidate.location !== undefined

const state = (more: Partial<GoState> = {}): GoState => ({
  covered: false,
  hasLayout: true,
  multiplePanes: true,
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

  it('ein Dialog oder die Suche behält die Tastatur: nichts geschieht', () => {
    for (const command of [
      'backToGrid',
      'features',
      'explorer',
      'sessions',
      'nextNeedsYou',
      'splitRight',
      'splitDown',
      'maximize',
      'closePane',
      'paneLeft',
      'paneRight',
      'paneUp',
      'paneDown'
    ] as const) {
      expect(planGo(command, state({ covered: true }))).toEqual({ do: 'nothing' })
    }
  })

  it('Vergrößern gibt es nur mit mehr als einem Feld; sonst tut das Kürzel nichts (app-rahmen/42)', () => {
    expect(planGo('maximize', state())).toEqual({ do: 'pane', action: 'maximize' })
    expect(planGo('maximize', state({ multiplePanes: false }))).toEqual({ do: 'nothing' })
  })

  it('Feld schließen und Nachbarfeld wählen brauchen mehr als ein Feld (app-rahmen/41)', () => {
    expect(planGo('closePane', state())).toEqual({ do: 'pane', action: 'close' })
    expect(planGo('closePane', state({ multiplePanes: false }))).toEqual({ do: 'nothing' })
    // Im Feld einer Shell schließt das Kürzel die Shell, auch ohne Teilung (terminal/43, Entscheidung 21).
    expect(planGo('closePane', state({ shellPane: true }))).toEqual({ do: 'closeShell' })
    expect(planGo('closePane', state({ shellPane: true, multiplePanes: false }))).toEqual({ do: 'closeShell' })
    expect(planGo('closePane', state({ shellPane: true, covered: true }))).toEqual({ do: 'nothing' })
    expect(planGo('maximize', state({ shellPane: true }))).toEqual({ do: 'pane', action: 'maximize' })
    expect(planGo('paneLeft', state())).toEqual({ do: 'pane', action: { focus: 'left' } })
    expect(planGo('paneRight', state())).toEqual({ do: 'pane', action: { focus: 'right' } })
    expect(planGo('paneUp', state())).toEqual({ do: 'pane', action: { focus: 'top' } })
    expect(planGo('paneDown', state())).toEqual({ do: 'pane', action: { focus: 'bottom' } })
    expect(planGo('paneDown', state({ multiplePanes: false }))).toEqual({ do: 'nothing' })
  })

  describe('Rechts teilen und Unten teilen', () => {
    it('teilt das aktive Feld, sobald eine Anordnung offen ist', () => {
      expect(planGo('splitRight', state())).toEqual({ do: 'pane', action: { split: 'right' } })
      expect(planGo('splitDown', state())).toEqual({ do: 'pane', action: { split: 'bottom' } })
    })

    it('im Raster sagt ein Hinweis, was fehlt', () => {
      for (const command of ['splitRight', 'splitDown'] as const) {
        expect(planGo(command, state({ hasLayout: false }))).toEqual({ do: 'notice', notice: 'besideNeedsContent' })
      }
    })
  })

  describe('Nächste Session, die dich braucht', () => {
    const sessions = [
      session('a', 'needs-you'),
      session('b', 'free'),
      session('c', 'needs-you'),
      session('d', 'needs-you')
    ]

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
