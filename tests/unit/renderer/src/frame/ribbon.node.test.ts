import { registeredArea, registeredPage } from '@tests/unit/renderer/src/frame/registered-area'
import { describe, expect, it } from 'vitest'
import { areaOfPage, chooseArea, followedArea, hasOverview, type ShownPage } from '@src/renderer/src/frame/ribbon'
import { RIBBON_AREAS } from '@src/shared/ribbon-areas'

const grid: ShownPage = { kind: 'grid', page: undefined, workflowView: undefined, fullscreen: false }

describe('Ribbon: Bereich der Seite im Hauptbereich (app-rahmen/65)', () => {
  it('das Raster gehört zum Workspace mit dem Session-Baum, Feature Backlog und Board zum Feature Backlog', () => {
    expect(areaOfPage(grid)).toBe('workspace')
    expect(areaOfPage({ ...grid, kind: 'features', workflowView: 'features' })).toBe('features')
    expect(areaOfPage({ ...grid, kind: 'board', workflowView: 'board' })).toBe('features')
  })

  it('Inbox, Workflows (auch ein Lauf) und Studio gehören zu sich', () => {
    expect(areaOfPage({ ...grid, kind: 'inbox', page: 'inbox' })).toBe('inbox')
    expect(areaOfPage({ ...grid, kind: 'workflows', page: 'workflows' })).toBe('workflows')
    expect(areaOfPage({ ...grid, kind: 'studio', page: registeredPage('studio') })).toBe('studio')
  })

  it('Felder, Worktree, Archiv, Beendete und Einstellungen gehören zu keinem Bereich', () => {
    expect(areaOfPage({ ...grid, kind: 'open', fullscreen: true })).toBeUndefined()
    expect(
      areaOfPage({ ...grid, kind: 'open', workflowView: 'features', fullscreen: true, tab: 'loose' })
    ).toBeUndefined()
    expect(areaOfPage({ ...grid, kind: 'worktree' })).toBeUndefined()
    expect(areaOfPage({ ...grid, kind: 'archive', page: 'archive' })).toBeUndefined()
    expect(areaOfPage({ ...grid, kind: 'ended', page: 'ended' })).toBeUndefined()
    expect(areaOfPage({ ...grid, kind: 'settings', page: 'settings' })).toBeUndefined()
  })

  it('die Seitenleiste folgt dem vorderen Tab: ein Workspace-Tab vorn gehört zum Workspace (app-rahmen/92)', () => {
    const workspace = { ...grid, kind: 'open', fullscreen: true, tab: 'workspace' } as const
    expect(areaOfPage(workspace)).toBe('workspace')
    expect(followedArea('features', areaOfPage(workspace))).toBe('workspace')
    // Zurück zum losen Tab mit dem Board folgt sie wieder dem Feature Backlog.
    expect(followedArea('workspace', areaOfPage({ ...grid, kind: 'board', workflowView: 'board', tab: 'loose' }))).toBe(
      'features'
    )
  })

  it('die Kosten gehören zu keinem Bereich: Man erreicht sie aus dem Raster wie aus dem Feature Backlog (kosten/06)', () => {
    expect(areaOfPage({ ...grid, kind: 'costs', page: 'costs' })).toBeUndefined()
  })
})

describe('Ribbon: der gewählte Bereich folgt der Seite (syncPlaceFromPage im Clickdummy)', () => {
  it('folgt, wenn der gewählte Bereich selbst eine Seite hat', () => {
    // Etwa Mod+Shift+F, Zurück oder die Suche öffnen eine andere Seite.
    expect(followedArea('workspace', 'features')).toBe('features')
    expect(followedArea('features', 'workspace')).toBe('workspace')
    expect(followedArea(registeredArea('studio').id, 'inbox')).toBe('inbox')
  })

  it('Dateien bleibt stehen; Arbeitsstände bleiben bei Session und Raster wie früher Worktrees (M15, 74)', () => {
    expect(followedArea('explorer', 'features')).toBeUndefined()
    expect(followedArea('workContexts', 'workspace')).toBeUndefined()
    // Seiten anderer Bereiche wählen weiter ihren Bereich.
    expect(followedArea('workContexts', 'inbox')).toBe('inbox')
    expect(followedArea('workContexts', 'features')).toBe('features')
  })

  it('nichts zu tun ohne Bereich der Seite oder beim selben Bereich', () => {
    expect(followedArea('workspace', undefined)).toBeUndefined()
    expect(followedArea('features', 'features')).toBeUndefined()
  })
})

describe('Ribbon: Klick auf einen Bereich (Entscheidung 4)', () => {
  it('der gewählte klappt die Seitenleiste ein und aus', () => {
    expect(chooseArea('workspace', 'workspace')).toEqual({ do: 'toggle' })
  })

  it('ein anderer zeigt sich mit seiner Übersicht, wo es eine gibt', () => {
    expect(chooseArea('features', 'workspace')).toEqual({ do: 'show', area: 'features', overview: true })
    expect(chooseArea('explorer', 'workspace')).toEqual({ do: 'show', area: 'explorer', overview: false })
    expect(chooseArea('workContexts', 'explorer')).toEqual({ do: 'show', area: 'workContexts', overview: true })
  })

  it('auf der Seite Einstellungen verlässt jeder Bereich die Seite, auch der gewählte, ohne einzuklappen (Entscheidung 28)', () => {
    expect(chooseArea('workspace', 'workspace', true)).toEqual({ do: 'show', area: 'workspace', overview: true })
    expect(chooseArea('features', 'workspace', true)).toEqual({ do: 'show', area: 'features', overview: true })
    expect(chooseArea('explorer', 'explorer', true)).toEqual({ do: 'show', area: 'explorer', overview: false })
  })

  it('Übersichten haben alle außer Dateien', () => {
    expect(RIBBON_AREAS.filter((area) => !hasOverview(area))).toEqual(['explorer'])
  })
})
