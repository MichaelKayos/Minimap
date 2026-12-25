import { describe, expect, it } from 'vitest'
import { ENVIRONMENT_ONLY, NEEDS_CLAUDE } from '@src/main/menu/app-menu-items'

describe('Einträge, die das Menü der App nachschaltet (user-interface/05)', () => {
  it('leitet die Einträge für Umgebung und Claude Code aus `enabled` im Register ab', () => {
    expect([...ENVIRONMENT_ONLY].sort()).toEqual([
      'file-search',
      'git-bar-toggle',
      'go-azure-devops',
      'go-backToGrid',
      'go-closePane',
      'go-explorer',
      'go-features',
      'go-inbox',
      'go-lastTab',
      'go-maximize',
      'go-monitor',
      'go-moveTabLeft',
      'go-moveTabRight',
      'go-newTab',
      'go-nextNeedsYou',
      'go-nextTab',
      'go-paneDown',
      'go-paneLeft',
      'go-paneRight',
      'go-paneUp',
      'go-previousTab',
      'go-projectMap',
      'go-pull-requests',
      'go-sessions',
      'go-settings',
      'go-splitDown',
      'go-splitRight',
      'go-studio',
      'go-whiteboards',
      'go-workContexts',
      'go-workflows',
      'go-workspace',
      'go-worktrees',
      'new-pr-work-context',
      'new-session',
      'new-session-dialog',
      'new-terminal',
      'next-decision',
      'project-setup',
      'save',
      'sidebar-toggle',
      'system-monitor'
    ])
    expect([...NEEDS_CLAUDE].sort()).toEqual(['new-session', 'new-session-dialog'])
  })
})
