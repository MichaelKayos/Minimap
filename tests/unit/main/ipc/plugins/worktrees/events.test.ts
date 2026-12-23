import { jsonSettings } from '@src/main/adapters/app-data/settings'
/**
 * `worktrees.added` und `worktrees.removed` (architecture/127): aus der Liste, die die Wächter des Kerns je Umgebung
 * melden (`createWorktreeViews`, wie in `worktree-watch.ts`), über den Schalter der Liste und den Ersatz des Sinks.
 * Der Worktree heißt wie in `git.*` nach seiner Arbeitskopie (`checkout`, der Name unter `.git/worktrees/`), nie nach
 * seinem Pfad.
 */
import { describe, expect, it, vi } from 'vitest'
import { createWorktreeViews } from '@src/main/git/worktree-views'
import { checkoutIdOfWorktree } from '@src/main/git/checkout-ids'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { worktreesMain } from '@src/main/ipc/plugins/worktrees'
import type { GitFiles } from '@src/main/ports/git-files'
import { createSettings } from '@src/main/settings'
import { absolutePath } from '@src/shared/brands'
import { gitPlugin } from '@src/shared/plugins/git'
import type { ViewWithChanges } from '@src/shared/workflow/worktree-tickets'
import { fakeAppData } from '@tests/fakes/app-data'
import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'
import { routeHarness } from '@tests/support/route-harness'

/** Git als Stand-in ohne Routen: Die Worktrees nutzen sie (`uses`), ohne sie stünden sie als „braucht Git“. */
const gitStandIn = defineMainPlugin(gitPlugin, {
  routes: () => ({ git: { dispose() {} }, gitActions: { dispose() {} }, gitBar: { dispose() {} } })
})

const repo = '/repo'
const view = (path: string, branch: string | null = `minimap/${path.split('/').pop()}`): ViewWithChanges => ({
  path,
  branch,
  base: 'main',
  owner: { kind: 'none' },
  state: null,
  since: 0
})

/**
 * Das Repository `/repo` mit seinen Worktrees unter `/w/<ordner>`: Jeder Ordner hat eine Datei `.git` mit `gitdir:`
 * auf `/repo/.git/worktrees/<name>`, und dort zeigt `gitdir` zurück. Der Name ist der des Ordners, außer in `names`.
 */
function repository(names: Record<string, string> = {}) {
  const state = { repo: true, folders: new Set<string>(), admins: new Set<string>() }
  const nameOf = (folder: string) => names[folder] ?? folder
  const folderOf = (name: string) => Object.entries(names).find(([, given]) => given === name)?.[0] ?? name
  const files: Pick<GitFiles, 'kind' | 'readText'> = {
    kind: async (entry) => {
      if (/^[\\/]repo$/.test(entry)) return state.repo ? 'directory' : undefined
      if (/^[\\/]repo[\\/]\.git$/.test(entry)) return state.repo ? 'directory' : undefined
      const folder = /^[\\/]w[\\/]([^\\/]+)[\\/]\.git$/.exec(entry)?.[1]
      return folder && state.folders.has(folder) ? 'file' : undefined
    },
    readText: async (entry) => {
      const folder = /^[\\/]w[\\/]([^\\/]+)[\\/]\.git$/.exec(entry)?.[1]
      if (folder && state.folders.has(folder)) return `gitdir: /repo/.git/worktrees/${nameOf(folder)}\n`
      const admin = /^[\\/]repo[\\/]\.git[\\/]worktrees[\\/]([^\\/]+)[\\/]gitdir$/.exec(entry)?.[1]
      return admin && state.repo && state.admins.has(admin) ? `/w/${folderOf(admin)}/.git\n` : undefined
    }
  }
  return {
    files,
    state,
    /** Legt Ordner und Eintrag im Git-Ordner an. */
    add(...folders: string[]) {
      for (const folder of folders) {
        state.folders.add(folder)
        state.admins.add(nameOf(folder))
      }
    }
  }
}

/** Bis alle Blicke der Erweiterung durch sind: Die Kennung liest sie aus Dateien. */
const settled = async () => {
  for (let round = 0; round < 30; round++) await new Promise((done) => setImmediate(done))
}

function setUp(names: Record<string, string> = {}) {
  const lists = createWorktreeViews<string>()
  const git = repository(names)
  const log = { error: vi.fn(), info: vi.fn() }
  const parts = {
    worktrees: lists as never,
    gitFiles: git.files,
    // Die Kennung der Arbeitskopie aus dem Port `Git`, wie `createGit` sie aus den Dateien liest (architecture/134).
    git: {
      checkout: {
        async idOfWorktree(environment: string, folder: string) {
          const id = await checkoutIdOfWorktree(environment, folder, git.files)
          return id === undefined ? { reason: 'unknown-checkout' } : { value: id }
        }
      }
    },
    registry: { environmentOf: () => ({ path: absolutePath(repo), name: 'repo' }) },
    system: { shell: { openPath: vi.fn() } },
    worktreeHolds: { held: {} as never }
  }
  const events = recordingEvents()
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const contributions = createPluginContributions(log)
  routeHarness((router) =>
    switchMainPlugins([gitStandIn, worktreesMain], router, parts as never, log, { settings, events, contributions })
  )
  // Sie startet beim ersten Gebrauch (erweiterungen/19): mit dem offenen Ordner wie in der App.
  contributions.environmentOpened(absolutePath(repo))
  /** Ein Fenster der Umgebung meldet seine Liste; die Ordner der Worktrees gibt es dann. */
  const show = async (...views: ViewWithChanges[]) => {
    git.add(...views.map((shown) => shown.path.split('/').pop() ?? ''))
    lists.setViews('fenster', repo, views)
    await settled()
  }
  return { lists, events, settings, contributions, show, git }
}

describe('Ereignisse der Worktrees (architecture/127)', () => {
  it('die erste Liste ist der Stand; danach je neuem Worktree added, je fehlendem removed, mit seiner Kennung', async () => {
    const { events, show } = setUp()
    await show(view('/w/a'))
    expect(events.events).toEqual([])
    await show(view('/w/a'), view('/w/b'))
    expectEvent(events, 'worktrees.added', { environment: repo, checkout: 'b', branch: 'minimap/b' })
    await show(view('/w/b'))
    expectEvent(events, 'worktrees.removed', { environment: repo, checkout: 'a', branch: 'minimap/a' })
    expect(events.names()).toEqual(['worktrees.added', 'worktrees.removed'])
  })

  it('die Nutzlast nennt keinen Pfad: die Kennung ist der Name unter .git/worktrees/, wie in git.*', async () => {
    const { events, show, git } = setUp({ b: 'b1' })
    await show(view('/w/a'))
    await show(view('/w/a'), view('/w/b'))
    const [added] = expectEvent(events, 'worktrees.added', { checkout: 'b1' })
    expect(added?.payload).toEqual({ environment: repo, checkout: 'b1', branch: 'minimap/b' })
    // Der Ordner ist schon weg, wenn die Liste ihn nicht mehr nennt: Die Kennung bleibt die gesehene.
    git.state.folders.delete('b')
    git.state.admins.delete('b1')
    await show(view('/w/a'))
    const [removed] = expectEvent(events, 'worktrees.removed', { checkout: 'b1' })
    expect(Object.keys(removed?.payload ?? {}).sort()).toEqual(['branch', 'checkout', 'environment'])
  })

  it('fehlt der Ordner eines neuen Worktrees schon, nennt der Git-Ordner seine Kennung; sonst kein Ereignis', async () => {
    const { events, show, git, lists } = setUp()
    await show(view('/w/a'))
    git.state.admins.add('weg')
    lists.setViews('fenster', repo, [view('/w/a'), view('/w/weg'), view('/w/fremd')])
    await settled()
    expectEvent(events, 'worktrees.added', { checkout: 'weg' })
    expect(events.names()).toEqual(['worktrees.added'])
  })

  it('ein anderer Branch oder Zustand im selben Ordner ist kein Ereignis; ohne Branch steht ein leerer', async () => {
    const { events, show } = setUp()
    await show(view('/w/a'))
    await show(view('/w/a', 'anders'))
    await show({ ...view('/w/a', 'anders'), state: { kind: 'missing' } } as ViewWithChanges)
    expect(events.events).toEqual([])
    await show(view('/w/a', 'anders'), view('/w/c', null))
    expectEvent(events, 'worktrees.added', { checkout: 'c', branch: '' })
  })

  it('nennt die Liste einen Branch, den Git nicht annähme, bleibt der Worktree, wie er war: kein removed', async () => {
    const { events, show } = setUp()
    await show(view('/w/a'))
    await show(view('/w/a', 'zwei Wörter'))
    await show(view('/w/a', 'zwei Wörter'), view('/w/b'))
    expect(events.names()).toEqual(['worktrees.added'])
  })

  it('schließt das letzte Fenster, vergisst sie den Stand: kein removed, das nächste Fenster setzt neu an', async () => {
    const { lists, events, show } = setUp()
    await show(view('/w/a'), view('/w/b'))
    lists.setViews('fenster', repo, undefined)
    await settled()
    expectNoEvent(events, 'worktrees.removed')
    await show(view('/w/a'))
    expect(events.events).toEqual([])
  })

  it('fehlt der Ordner der Umgebung, meldet die leere Liste kein removed; kommt er wieder, kein added', async () => {
    const { lists, events, show, git } = setUp()
    await show(view('/w/a'), view('/w/b'))
    // So meldet der Wächter einen fehlenden Hauptordner (`readWorktrees`): eine leere Liste.
    git.state.repo = false
    lists.setViews('fenster', repo, [])
    await settled()
    lists.setViews('fenster', repo, [])
    await settled()
    expect(events.events).toEqual([])
    git.state.repo = true
    await show(view('/w/a'), view('/w/b'))
    expect(events.events).toEqual([])
    await show(view('/w/a'))
    expect(events.names()).toEqual(['worktrees.removed'])
    expectEvent(events, 'worktrees.removed', { checkout: 'b' })
  })

  it('abgeschaltet meldet sie nichts; eingeschaltet ohne Nachmeldung, die nächste Änderung genau einmal', async () => {
    const { events, settings, show } = setUp()
    await show(view('/w/a'))
    settings.set('pluginSwitches', { worktrees: 'off' })
    await show(view('/w/a'), view('/w/b'))
    expect(events.events).toEqual([])

    settings.set('pluginSwitches', {})
    await settled()
    expect(events.events).toEqual([])
    await show(view('/w/a'), view('/w/b'), view('/w/c'))
    expect(events.names()).toEqual(['worktrees.added'])
    expectEvent(events, 'worktrees.added', { checkout: 'c' })
  })
})
