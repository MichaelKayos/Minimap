/**
 * Die Verwaltung der Worktrees als Kern-Erweiterung (erweiterungen/08, nur die Verwaltung): Vertrag und Texte kommen
 * aus ihrem Eintrag, unter den alten Kanälen. Einen Ribbon-Bereich bringt sie nicht mehr mit: Die Worktrees stehen
 * als Gruppe unter Arbeitsstände (M15, Ticket 74). Anlegen, Vorbereiten und die Liste der Worktrees bleiben im Bereich
 * Git, seit architecture/130 bei der festen Erweiterung Git.
 */
import { describe, expect, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { contract } from '@src/shared/contract'
import { createApi, type Transport } from '@src/shared/contract/client'
import { git } from '@src/shared/contract/git'
import { worktrees } from '@src/shared/contract/worktrees'
import { messagesFor } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { worktreesPlugin } from '@src/shared/plugins/worktrees'
import { worktreesWithContract } from '@src/shared/plugins/worktrees/contract'
import { startOrder } from '@src/shared/plugins/order'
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
    expect(Object.keys(contractOf([worktreesWithContract]))).toEqual(['worktrees'])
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

  it('Anlegen, Vorbereiten, Diff, Ansicht und die Liste der Worktrees bleiben im Bereich Git (feste Erweiterung)', () => {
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

  it('bringt keinen Ribbon-Bereich mit: Die Worktrees stehen als Gruppe unter Arbeitsstände (M15, Ticket 74)', () => {
    expect(ribbonAreasOf([worktreesPlugin])).toEqual([])
    expect(RIBBON_AREAS).not.toContain('worktrees')
    expect(isCoreRibbonArea('workContexts')).toBe(true)
    expect(RIBBON_AREAS.indexOf('workContexts')).toBe(
      RIBBON_AREAS.findIndex((area: string) => area === 'pull-requests') - 1
    )
  })

  it('„Gehe zu › Worktrees“ bleibt im Kern und steht vor Pull Requests und Studio, ohne Befehl der Erweiterung (M15, Ticket 74)', () => {
    const menu = Object.keys(appMenuCommands)
    expect(menu.indexOf('go-worktrees')).toBe(menu.indexOf('go-pull-requests') - 1)
    expect(menu.indexOf('go-pull-requests')).toBeLessThan(menu.indexOf('go-studio'))
    expect(appMenuCommands['go-worktrees' as keyof typeof appMenuCommands].title(messagesFor('de'))).toBe('Worktrees')
    expect(iconsOf(corePlugins)).not.toHaveProperty('go-worktrees')
  })

  it('der Client baut ihren Bereich aus dem Vertrag (aus `client.test.ts`, erweiterungen/22)', () => {
    const transport = {
      invoke: () => Promise.resolve(undefined),
      send: () => {},
      on: () => {},
      boot: { host: { id: 'linux' }, language: 'en' }
    } satisfies Transport
    const api = createApi(transport)
    // Die Verwaltung der Worktrees steht im Bereich der Kern-Erweiterung, mit den alten Kanälen (erweiterungen/08).
    expect(Object.keys(api.worktrees).sort()).toEqual([
      'cleanUp',
      'cleanUpPreview',
      'deleteKeptBranch',
      'openFolder',
      'removeEntries',
      'removeEntriesPreview',
      'removeWorktree',
      'worktreeCommit'
    ])
  })

  it('nutzt `git` und startet nach ihr (architecture/130)', () => {
    expect(worktreesPlugin.uses).toEqual(['git'])
    const { start, states } = startOrder(corePlugins)
    expect(start.indexOf('git')).toBeLessThan(start.indexOf('worktrees'))
    expect(states.get('worktrees')).toEqual({ state: 'ready' })
  })
})
