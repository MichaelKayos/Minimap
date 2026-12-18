import { describe, expect, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import {
  DEFAULT_RIBBON_AREA,
  isRibbonArea,
  ribbonAreaOf,
  ribbonAreas,
  RIBBON_AREAS,
  STORED_RIBBON_AREAS
} from '@src/shared/ribbon-areas'

describe('Ribbon-Bereiche als Modell (app-rahmen/64)', () => {
  it('nennt die sieben Bereiche in der Reihenfolge des Ribbons; Sessions steht im Workspace (Entscheidung 2)', () => {
    expect(ribbonAreas.map(({ id }) => id)).toEqual([
      'workspace',
      'features',
      'inbox',
      'workflows',
      'explorer',
      'worktrees',
      'studio'
    ])
    expect(RIBBON_AREAS).toEqual(ribbonAreas.map(({ id }) => id))
  })

  it('eine Übersichtsseite haben alle außer Dateien und Worktrees', () => {
    expect(ribbonAreas.filter(({ overview }) => overview).map(({ id }) => id)).toEqual([
      'workspace',
      'features',
      'inbox',
      'workflows',
      'studio'
    ])
  })

  it('je Bereich ein Befehl unter „Gehe zu“; Dateien und Feature Backlog behalten ihre IDs (Entscheidung 14)', () => {
    expect(Object.fromEntries(ribbonAreas.map(({ id, command }) => [id, command]))).toEqual({
      workspace: 'go-workspace',
      features: 'go-features',
      inbox: 'go-inbox',
      workflows: 'go-workflows',
      explorer: 'go-explorer',
      worktrees: 'go-worktrees',
      studio: 'go-studio'
    })
    for (const { command } of ribbonAreas) expect(appMenuCommands[command].menu).toBe('go')
    // „Gehe zu › Sessions“ bleibt als Befehl, ist aber kein eigener Bereich mehr.
    expect(appMenuCommands['go-sessions'].menu).toBe('go')
  })

  it('die alten Reiter sind Ribbon-Bereiche mit derselben ID; ohne gemerkten gilt Workspace (app-rahmen/65)', () => {
    expect(['explorer', 'worktrees', 'studio'].every(isRibbonArea)).toBe(true)
    expect(isRibbonArea('sessions')).toBe(false)
    expect(isRibbonArea('nextNeedsYou')).toBe(false)
    expect(DEFAULT_RIBBON_AREA).toBe('workspace')
  })

  it('ein gemerktes „sessions“ wird weiter angenommen und gilt als Workspace', () => {
    expect(STORED_RIBBON_AREAS).toEqual([...RIBBON_AREAS, 'sessions'])
    expect(ribbonAreaOf('sessions')).toBe('workspace')
    for (const area of RIBBON_AREAS) expect(ribbonAreaOf(area)).toBe(area)
  })
})
