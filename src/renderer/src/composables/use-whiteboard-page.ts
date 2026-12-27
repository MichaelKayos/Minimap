/**
 * Die Seite, zu der das Whiteboard über der App gehört (app-whiteboards/06): ihr Schlüssel, ihr Titel und der Weg zu
 * einer gespeicherten. Eine Seite kommt nur nach vorn, wenn es sie heute ganz gibt; nichts startet dabei.
 */
import { computed, watch } from 'vue'
import type { WhiteboardPage } from '../../../shared/whiteboard/saved'
import type { WhiteboardView } from '../../../shared/whiteboard/view'
import { refresh, toStored } from '../frame/layout-memory'
import { tabTitle } from '../frame/tab-bar'
import { contentsOf, type View } from '../frame/view-history'
import { useViewStore } from '../stores/view'
import { useViewTabsStore } from '../stores/view-tabs'
import { BLANK_PAGE, useWhiteboardStore } from '../stores/whiteboard'
import { useWorkspaceLibraryStore } from '../stores/workspace-library'
import { useWorktreesStore } from '../stores/worktrees'
import { locatedContent, pageFromStored, pageToStored, type Page } from '../whiteboard/page'
import { useMessages } from './use-i18n'
import { usePageExists } from './use-page-exists'
import { usePageKey } from './use-page-key'
import { useTabNames } from './use-tab-names'
import { useWorkspaceRestore } from './use-workspace-restore'

/** Eine Seite, festgehalten für eine Antwort, die erst nach einem Seitenwechsel kommt. */
export interface HeldPage {
  /** Was die Datei über sie sagt. */
  home: WhiteboardPage
  /** Ob eine gespeicherte Ansicht heute diese Seite meint. */
  is(stored: WhiteboardView): boolean
}

export function useWhiteboardPage() {
  const t = useMessages()
  const tabNames = useTabNames()
  const store = useWhiteboardStore()
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const worktrees = useWorktreesStore()
  const library = useWorkspaceLibraryStore()
  const pages = usePageExists()
  const restore = useWorkspaceRestore()
  const { names, current, keyOf } = usePageKey()

  const currentKey = computed(() => keyOf(current.value))
  const key = computed(() => (store.blank ? BLANK_PAGE : currentKey.value))
  watch(currentKey, (now) => store.visit(now, current.value, keyOf), { immediate: true, flush: 'sync' })

  function title(): string {
    const tab = viewTabs.tabList.find(({ front }) => front)
    return tab ? tabTitle(tab, t.value, tabNames) : t.value.whiteboard.board
  }

  /** Die gezeigte Seite. */
  function hold(): HeldPage {
    const page = current.value
    const stored = pageToStored(page, names)
    return {
      home: { title: title(), ...(stored && { view: stored }) },
      is(other) {
        const found = pageFromStored(other)
        return !!found && keyOf(found) === keyOf(page)
      }
    }
  }

  /** Der Worktree, wie Git ihn nennt; `undefined`, wenn es ihn nicht mehr gibt. */
  const worktreeAt = (place: string): string | undefined =>
    worktrees.worktrees.find(({ path }) => names.worktree(path) === place)?.path

  /** Öffnet eine Anordnung nur, wenn jeder Inhalt noch da ist; eine Session wie nach dem Neustart. */
  async function openLayout(target: Extract<View, { kind: 'open' }>): Promise<void> {
    const stored = toStored(target.layout, false)
    const resolve = stored && (await restore(stored)).resolve
    const layout = refresh(target.layout, (content) => {
      const located = locatedContent(content, worktreeAt)
      return located && resolve ? resolve(located) : located
    })
    if (!layout) return
    const page: View = { kind: 'open', layout }
    if (keyOf({ view: page }) !== keyOf({ view: target })) return
    const [content, ...others] = contentsOf(page)
    if (content && !others.length) await viewTabs.openInNewTab({ content })
    else await view.navigate({ type: 'workspace-tab', layout })
  }

  async function openPage({ view: target, workspaceId }: Page): Promise<void> {
    if (workspaceId !== undefined) return void (await library.openView(workspaceId))
    if (target.kind === 'open') return openLayout(target)
    const path = target.kind === 'worktree' && target.path !== null ? worktreeAt(target.path) : undefined
    const page = path === undefined ? target : ({ kind: 'worktree', path } as const)
    if (pages.exists(page)) await viewTabs.openInNewTab({ view: page })
  }

  /** Bringt die Seite nach vorn, in ihrem Tab oder einem neuen. `false`: Es gibt sie nicht mehr. */
  async function reach(stored: WhiteboardView): Promise<boolean> {
    const page = pageFromStored(stored)
    if (!page) return false
    const wanted = keyOf(page)
    const tab = viewTabs.tabList.find((one) => keyOf(one) === wanted)
    if (tab) await viewTabs.showTab(tab.id)
    else await openPage(page)
    return currentKey.value === wanted
  }

  return { key, title, hold, reach }
}

export type WhiteboardPageAccess = ReturnType<typeof useWhiteboardPage>
