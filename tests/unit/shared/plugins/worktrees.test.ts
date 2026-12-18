/**
 * Die Verwaltung der Worktrees als Kern-Erweiterung (erweiterungen/08, nur die Verwaltung): Vertrag, Texte und
 * Ribbon-Bereich kommen aus ihrem Eintrag, unter den alten Kanälen und an ihrem alten Platz. Anlegen, Vorbereiten
 * und die Liste der Worktrees bleiben im Bereich Git des Kerns.
 */
import { describe, expect, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { contract } from '@src/shared/contract'
import { git } from '@src/shared/contract/git'
import { worktrees } from '@src/shared/contract/worktrees'
import { messagesFor } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { worktreesPlugin } from '@src/shared/plugins/worktrees'
import { contractOf, iconsOf, ribbonAreasOf, settingsOf } from '@src/shared/plugins/registry'
import { isCoreRibbonArea, RIBBON_AREAS } from '@src/shared/ribbon-areas'

describe('Worktrees als Kern-Erweiterung (erweiterungen/08)', () => {
  it('steht in der Liste der Kern-Erweiterungen, mit Namen aus ihrem Katalog', () => {
    expect(corePlugins.map(({ id }) => id)).toContain('worktrees')
    expect(worktreesPlugin.title?.(messagesFor('de'))).toBe('Worktrees')
    expect(worktreesPlugin.title?.(messagesFor('en'))).toBe('Worktrees')
    expect(settingsOf([worktreesPlugin])).toEqual({})
  })

  it('die Einträge der Verwaltung ziehen aus `git` in den Bereich `worktrees`, mit unveränderten Kanälen', () => {
    expect(Object.keys(contractOf([worktreesPlugin]))).toEqual(['worktrees'])
    expect(contract.worktrees).toBe(worktrees)
    expect(Object.fromEntries(Object.entries(worktrees).map(([name, entry]) => [name, entry.channel]))).toEqual({
      openFolder: 'git.open-folder',
      worktreeCommit: 'git.worktree-commit',
      cleanUpPreview: 'git.clean-up-preview',
      cleanUp: 'git.clean-up',
      removeWorktree: 'git.remove-worktree',
      deleteKeptBranch: 'git.delete-kept-branch',
      removeEntriesPreview: 'git.remove-entries-preview',
      removeEntries: 'git.remove-entries'
    })
    for (const name of Object.keys(worktrees)) expect(git).not.toHaveProperty(name)
  })

  it('Anlegen, Vorbereiten, Diff, Ansicht und die Liste der Worktrees bleiben im Kern (Bereich Git)', () => {
    // Die Ansicht (`worktreeDetails`) liest auch die Prüfung eines Tickets, auch ohne die Erweiterung.
    const core = [
      'watchWorktrees',
      'worktrees',
      'worktreeDiff',
      'worktreeDetails',
      'prepareWorktree',
      'discardIncomplete'
    ]
    for (const name of core) expect(git).toHaveProperty(name)
  })

  it('der Ribbon-Bereich kommt aus ihrem Eintrag und steht wie bisher zwischen Dateien und Studio', () => {
    expect(isCoreRibbonArea('worktrees')).toBe(false)
    expect(ribbonAreasOf([worktreesPlugin])).toMatchObject([
      { id: 'worktrees', icon: 'branch', overview: false, focus: true, before: 'studio' }
    ])
    expect(RIBBON_AREAS.indexOf('worktrees')).toBe(RIBBON_AREAS.indexOf('explorer') + 1)
    expect(RIBBON_AREAS.indexOf('worktrees')).toBe(RIBBON_AREAS.indexOf('studio') - 1)
  })

  it('„Gehe zu › Worktrees“ steht vor Studio; in der Suche mit dem Symbol des Branches', () => {
    const menu = Object.keys(appMenuCommands)
    expect(menu.indexOf('go-worktrees')).toBe(menu.indexOf('go-studio') - 1)
    expect(appMenuCommands['go-worktrees' as keyof typeof appMenuCommands].title(messagesFor('de'))).toBe('Worktrees')
    expect(iconsOf(corePlugins)).toHaveProperty('go-worktrees', 'branch')
  })
})
