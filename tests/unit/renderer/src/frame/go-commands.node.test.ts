import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
import { describe, expect, it } from 'vitest'
import { appMenuKeys } from '@src/shared/app-menu-commands'
import type { Session } from '@src/shared/session'
import { nextNeedingYou, planGo, type GoState } from '@src/renderer/src/frame/go-commands'
import { session as buildSession } from '@tests/unit/builders'

const session = (id: string, status: Session['status'] = 'free', location: Session['location'] = 'app'): Session =>
  buildSession({ id, location, status, title: `Titel ${id}` })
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
  it('die Tabs (app-rahmen/98): Wechsel, neuer Tab, Schließen und Verschieben; unter einem Dialog nichts', () => {
    expect(planGo('nextTab', state())).toEqual({ do: 'tab', action: 'next' })
    expect(planGo('previousTab', state())).toEqual({ do: 'tab', action: 'previous' })
    expect(planGo('lastTab', state())).toEqual({ do: 'tab', action: 'last' })
    expect(planGo('newTab', state())).toEqual({ do: 'tab', action: 'new' })
    expect(planGo('closeTab', state())).toEqual({ do: 'tab', action: 'close' })
    expect(planGo('moveTabLeft', state())).toEqual({ do: 'tab', action: { move: -1 } })
    expect(planGo('moveTabRight', state())).toEqual({ do: 'tab', action: { move: 1 } })
    expect(planGo('closeTab', state({ covered: true }))).toEqual({ do: 'nothing' })
  })

  it('„Zurück zu den Sessions“, „Features“ und „Session wechseln“ führen aus, was ihr Name sagt', () => {
    expect(planGo('backToGrid', state())).toEqual({ do: 'backToGrid' })
    // Strg+Umschalt+F, E und S wählen ihren Bereich im Ribbon (app-rahmen/65): das Feature
    // Backlog mit seiner Seite, Dateien mit dem Fokus im Baum. Sessions ist kein Bereich mehr:
    // Es wählt den Workspace und bringt den Fokus in dessen Session-Baum, ohne die Seite zu wechseln.
    expect(planGo('features', state())).toEqual({ do: 'area', area: 'features', overview: true, focus: false })
    expect(planGo('explorer', state())).toEqual({ do: 'area', area: 'explorer', overview: false, focus: true })
    expect(planGo('sessions', state())).toEqual({
      do: 'area',
      area: 'workspace',
      overview: false,
      focus: true,
      section: 'sessions'
    })
  })

  it('die übrigen Ribbon-Bereiche wählen sich und zeigen ihre Seite oder ihre Liste (app-rahmen/65)', () => {
    expect(planGo('workspace', state())).toEqual({ do: 'area', area: 'workspace', overview: true, focus: false })
    expect(planGo('inbox', state())).toEqual({ do: 'area', area: 'inbox', overview: true, focus: false })
    expect(planGo('workflows', state())).toEqual({ do: 'area', area: 'workflows', overview: true, focus: false })
    expect(planGo('workContexts', state())).toEqual({ do: 'area', area: 'workContexts', overview: true, focus: true })
    expect(planGo(registeredArea('studio').id, state())).toEqual({
      do: 'area',
      area: 'studio',
      overview: true,
      focus: true
    })
    expect(planGo('projectMap', state())).toEqual({ do: 'area', area: 'projectMap', overview: true, focus: false })
  })

  it('„Gehe zu › Worktrees“ wählt Arbeitsstände und bringt den Fokus in die Gruppe Worktrees, ohne die Seite zu wechseln (M15, 74)', () => {
    expect(planGo('worktrees', state())).toEqual({
      do: 'area',
      area: 'workContexts',
      overview: false,
      focus: true,
      section: 'worktrees'
    })
  })

  it('„Einstellungen“ öffnet die Seite Einstellungen; kein Ribbon-Bereich (app-rahmen/75)', () => {
    expect(planGo('settings', state())).toEqual({ do: 'settings' })
    expect(planGo('settings', state({ covered: true }))).toEqual({ do: 'nothing' })
  })

  it('IDs und Kürzel von Explorer, Sessions und Feature Backlog bleiben; die neuen Bereiche haben keins, Einstellungen Strg+,', () => {
    expect(appMenuKeys('win32', 'go-explorer')).toBe('Control+Shift+E')
    expect(appMenuKeys('win32', 'go-sessions')).toBe('Control+Shift+S')
    expect(appMenuKeys('win32', 'go-features')).toBe('Control+Shift+F')
    expect(appMenuKeys('darwin', 'go-explorer')).toBe('Command+Shift+E')
    for (const id of [
      'go-workspace',
      'go-inbox',
      'go-workflows',
      'go-worktrees',
      registeredArea('studio').command,
      'go-projectMap'
    ] as const) {
      expect(appMenuKeys('win32', id)).toBe('')
      expect(appMenuKeys('darwin', id)).toBe('')
    }
    // Einstellungen: die Konvention der Systeme (app-rahmen/84, Plan einstellungen-neu, Entscheidung 7).
    expect(appMenuKeys('win32', 'go-settings')).toBe('Control+,')
    expect(appMenuKeys('linux', 'go-settings')).toBe('Control+,')
    expect(appMenuKeys('darwin', 'go-settings')).toBe('Command+,')
  })

  it('ein Dialog oder die Suche behält die Tastatur: nichts geschieht', () => {
    for (const command of [
      'backToGrid',
      'features',
      'explorer',
      'sessions',
      'workspace',
      'inbox',
      'workflows',
      registeredArea('studio').id,
      'projectMap',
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
    // Ein Feld mit Inhalt lässt sich auch ohne Teilung schließen: Es bleibt leer stehen.
    expect(planGo('closePane', state({ closablePane: true }))).toEqual({ do: 'pane', action: 'close' })
    expect(planGo('closePane', state({ closablePane: true, multiplePanes: false }))).toEqual({
      do: 'pane',
      action: 'close'
    })
    expect(planGo('closePane', state({ closablePane: true, covered: true }))).toEqual({ do: 'nothing' })
    expect(planGo('maximize', state({ closablePane: true }))).toEqual({ do: 'pane', action: 'maximize' })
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
