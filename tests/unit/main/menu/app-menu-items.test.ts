import { describe, expect, it } from 'vitest'
import { ENVIRONMENT_ONLY, NEEDS_CLAUDE } from '../../../../src/main/menu/app-menu-items'

describe('Einträge, die das Menü der App nachschaltet (technik/140)', () => {
  it('leitet die Einträge für Umgebung und Claude Code aus `enabled` im Register ab', () => {
    expect([...ENVIRONMENT_ONLY].sort()).toEqual([
      'file-search',
      'go-backToGrid',
      'go-closePane',
      'go-explorer',
      'go-features',
      'go-maximize',
      'go-nextNeedsYou',
      'go-paneDown',
      'go-paneLeft',
      'go-paneRight',
      'go-paneUp',
      'go-sessions',
      'go-splitDown',
      'go-splitRight',
      'new-session',
      'new-session-dialog',
      'new-terminal',
      'project-setup',
      'save',
      'sidebar-toggle'
    ])
    expect([...NEEDS_CLAUDE].sort()).toEqual(['new-session', 'new-session-dialog'])
  })
})
