import { describe, expect, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import {
  DEFAULT_RIBBON_AREA,
  isRibbonArea,
  LISTED_RIBBON_AREAS,
  ribbonAreaOf,
  ribbonAreas,
  storedRibbonAreas,
  RIBBON_AREAS,
  STORED_RIBBON_AREAS
} from '@src/shared/ribbon-areas'

describe('Ribbon-Bereiche als Modell (app-rahmen/64)', () => {
  it('nennt die elf Bereiche in der Reihenfolge des Ribbons; Sessions steht im Workspace, Worktrees unter Arbeitsstände, der Systemmonitor am Ende (systemmonitor/04)', () => {
    expect(ribbonAreas.map(({ id }) => id)).toEqual([
      'workspace',
      'features',
      'inbox',
      'workflows',
      'whiteboards',
      'explorer',
      'workContexts',
      'pull-requests',
      'azure-devops',
      'studio',
      'projectMap',
      'monitor'
    ])
    expect(RIBBON_AREAS).toEqual(ribbonAreas.map(({ id }) => id))
  })

  it('eine Übersichtsseite haben alle außer Dateien', () => {
    expect(ribbonAreas.filter(({ overview }) => overview).map(({ id }) => id)).toEqual([
      'workspace',
      'features',
      'inbox',
      'workflows',
      'whiteboards',
      'workContexts',
      'pull-requests',
      'azure-devops',
      'studio',
      'projectMap',
      'monitor'
    ])
  })

  it('je Bereich ein Befehl unter „Gehe zu“; Dateien und Feature Backlog behalten ihre IDs (Entscheidung 14)', () => {
    expect(Object.fromEntries(ribbonAreas.map(({ id, command }) => [id, command]))).toEqual({
      workspace: 'go-workspace',
      features: 'go-features',
      inbox: 'go-inbox',
      workflows: 'go-workflows',
      whiteboards: 'go-whiteboards',
      explorer: 'go-explorer',
      workContexts: 'go-workContexts',
      'pull-requests': 'go-pull-requests',
      'azure-devops': 'go-azure-devops',
      studio: 'go-studio',
      projectMap: 'go-projectMap',
      monitor: 'go-monitor'
    })
    for (const { command } of ribbonAreas) expect(appMenuCommands[command].menu).toBe('go')
    // „Gehe zu › Sessions“ und „Gehe zu › Worktrees“ bleiben als Befehle, sind aber keine eigenen Bereiche mehr.
    expect(appMenuCommands['go-sessions'].menu).toBe('go')
    expect(appMenuCommands['go-worktrees'].menu).toBe('go')
  })

  it('die alten Reiter sind Ribbon-Bereiche mit derselben ID; ohne gemerkten gilt Workspace (app-rahmen/65)', () => {
    expect(['explorer', 'studio'].every((id) => isRibbonArea(id))).toBe(true)
    expect(isRibbonArea('sessions')).toBe(false)
    expect(isRibbonArea('worktrees')).toBe(false)
    expect(isRibbonArea('nextNeedsYou')).toBe(false)
    expect(DEFAULT_RIBBON_AREA).toBe('workspace')
  })

  it('Arbeitsstände stehen, wo Worktrees standen: Alle anderen Bereiche behalten Platz und Kürzel (M15, 74)', () => {
    expect(RIBBON_AREAS.filter((area) => area !== 'workContexts')).toEqual([
      'workspace',
      'features',
      'inbox',
      'workflows',
      'whiteboards',
      'explorer',
      'pull-requests',
      'azure-devops',
      'studio',
      'projectMap',
      'monitor'
    ])
    expect(RIBBON_AREAS.indexOf('workContexts')).toBe(RIBBON_AREAS.indexOf('explorer') + 1)
    for (const id of ['go-features', 'go-explorer', 'go-sessions'] as const)
      expect(appMenuCommands[id].keys).toBeDefined()
  })

  it('ein gemerktes „sessions“ gilt als Workspace, ein gemerktes „worktrees“ als Arbeitsstände', () => {
    expect(STORED_RIBBON_AREAS).toEqual([...RIBBON_AREAS, 'worktrees', 'sessions'])
    expect(ribbonAreaOf('sessions')).toBe('workspace')
    expect(ribbonAreaOf('worktrees')).toBe('workContexts')
    for (const area of RIBBON_AREAS) expect(ribbonAreaOf(area)).toBe(area)
  })

  it('gemerkte Listen des Ribbons: „worktrees“ steht als Arbeitsstände an seiner Stelle, jeder Bereich einmal', () => {
    expect(LISTED_RIBBON_AREAS).toEqual([...RIBBON_AREAS, 'worktrees'])
    expect(storedRibbonAreas(['explorer', 'worktrees', 'features'])).toEqual(['explorer', 'workContexts', 'features'])
    expect(storedRibbonAreas(['worktrees', 'explorer', 'workContexts'])).toEqual(['workContexts', 'explorer'])
    expect(storedRibbonAreas([])).toEqual([])
  })
})
