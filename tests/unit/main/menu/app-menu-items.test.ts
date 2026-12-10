import { describe, expect, it } from 'vitest'
import { ENVIRONMENT_ONLY, NEEDS_CLAUDE } from '../../../../src/main/menu/app-menu-items'

describe('Einträge, die das Menü der App nachschaltet (technik/140)', () => {
  it('leitet die Einträge für Umgebung und Claude Code aus `enabled` im Register ab', () => {
    expect([...ENVIRONMENT_ONLY].sort()).toEqual([
      'file-search',
      'go-backToGrid',
      'go-explorer',
      'go-features',
      'go-nextNeedsYou',
      'go-openBeside',
      'go-sessions',
      'new-session',
      'new-session-dialog',
      'project-setup',
      'save',
      'sidebar-toggle'
    ])
    expect([...NEEDS_CLAUDE].sort()).toEqual(['new-session', 'new-session-dialog'])
  })
})
