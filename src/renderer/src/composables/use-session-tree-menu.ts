import { computed, nextTick, ref, watch, type Ref } from 'vue'
import { menuEntries, treeHeadingCommands, type TreeHeadingState } from '../../../shared/commands'
import type { Session } from '../../../shared/session'
import { api } from '../app/api'
import { toMenuItems, type MenuItem } from '../menus/menu-items'
import { sessionsUnder, shellKey, type TreeNode, type TreeRow as AnyTreeRow } from '../sessions/session-tree'
import { useDialogsStore } from '../stores/dialogs'
import { useSessionMenuStore } from '../stores/session-menu'
import { useStartupStore } from '../stores/startup'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useMessages } from './use-i18n'
import { useShellMenu } from './use-shell-menu'
import { useShowAlone } from './use-show-alone'

type TreeRow = AnyTreeRow<Session>

/** Was der Baum (SessionTree.vue) dem Kontextmenü leiht: Zeilen, Fokus und seine Aktionen. */
interface TreeMenuDeps {
  rowOf: (key: string | undefined) => TreeRow | undefined
  rowElement: (key: string | undefined) => HTMLElement | undefined
  focusKey: Ref<string | undefined>
  focusRow: (key: string | undefined) => void
  focusTree: () => void
  hideTip: () => void
  labelOf: (row: TreeRow) => string
  openSession: (session: Session) => void
  toggle: (row: TreeRow) => void
  newTerminal: (node: TreeNode<Session>) => void
  archive: (session: Session, title: string) => Promise<void>
  archiveAll: (key: string, sessions: readonly Session[]) => Promise<void>
  archivingFolds: Ref<Set<string>>
  /** Die Ereignisse des Baums (SessionTree.vue), die das Menü auslöst. */
  emit: TreeMenuEmit
}

interface TreeMenuEmit {
  (event: 'open-beside', session: Session): void
  (event: 'open-ticket', path: string): void
  (event: 'new-ticket-session', path: string): void
  (event: 'new-feature-session', id: string): void
  (event: 'new-session'): void
}

/**
 * Das Kontextmenü einer Zeile im Session-Baum: für eine Session wie auf der
 * Kachel, für eine Shell wie auf ihrer Kachel, für eine Überschrift ihre
 * Befehle (`treeHeadingCommands`). Mit der Maus oder der Tastatur geöffnet.
 */
export function useSessionTreeMenu(deps: TreeMenuDeps) {
  const { rowOf, rowElement, emit } = deps
  const dialogs = useDialogsStore()
  const sessionMenu = useSessionMenuStore()
  /** Neue Session und Fortsetzen sind aus, solange Claude Code nicht bereit ist (app-rahmen/32). */
  const startup = useStartupStore()
  const board = useWorkflowStateStore()
  const shellMenuItems = useShellMenu()
  const { openSessionInNewTab } = useShowAlone()
  const t = useMessages()

  /** Wo und für welche Zeile; `id` zählt die Menüs, damit ein neues frisch beginnt. */
  const menu = ref<{ id: number; key: string; x: number; y: number; keyboard: boolean }>()
  let menuCount = 0
  /** Einträge und Name kommen live aus der Zeile, etwa ein gesperrtes „Session beenden“ oder „Aufklappen“. */
  const menuView = computed(() => {
    const row = rowOf(menu.value?.key)
    if (!row) return undefined
    const { node } = row
    const title = node.kind === 'session' || node.kind === 'shell' ? node.title : deps.labelOf(row)
    return {
      label: t.value.sidebar.menuLabel(title),
      items:
        node.kind === 'session'
          ? sessionItems(node.session, title)
          : node.kind === 'shell'
            ? shellItems(node.shell.id)
            : headingItems(row)
    }
  })

  // Fällt die Zeile weg (archiviert, umgezogen), schließt ihr Menü; der Fokus bleibt im Baum.
  watch(menuView, (view) => {
    if (menu.value && !view) closeMenu(true)
  })

  /** Wie auf der Kachel (`sessionMenu.entries`), mit allen Einträgen. */
  function sessionItems(session: Session, title: string): MenuItem[] {
    const ticket = sessionMenu.ticketOf(session)
    return toMenuItems(sessionMenu.entries(session, 'tree'), {
      'session-open': () => deps.openSession(session),
      'session-new-tab': () => void openSessionInNewTab(session),
      'session-beside': () => emit('open-beside', session),
      'session-right-sidebar': () => sessionMenu.choose({ sessionId: session.id, action: 'session-right-sidebar' }),
      'session-rename': () => {
        // Der Dialog gibt den Fokus beim Schließen dorthin zurück, wo er beim Öffnen stand: auf die Zeile.
        rowElement(`s:${session.id}`)?.focus()
        dialogs.openRename(session)
      },
      'session-archive': () => void deps.archive(session, title),
      'session-ticket': () => ticket && emit('open-ticket', ticket),
      'session-link': () => {
        // Wie beim Umbenennen: Der Dialog gibt den Fokus beim Schließen an die Zeile zurück.
        rowElement(`s:${session.id}`)?.focus()
        dialogs.show({ kind: 'link', sessionId: session.id })
      },
      'session-resume': () => void sessionMenu.choose({ sessionId: session.id, action: 'session-resume' }),
      'session-stop': () => void sessionMenu.stop(session)
    })
  }

  /** Wie ✕ und „Neu öffnen“ auf Kachel und Feld (terminal/45): Schließen fragt, solange ein Programm läuft. */
  function shellItems(id: string): MenuItem[] {
    return shellMenuItems(id, () => rowElement(shellKey(id))?.focus())
  }

  /** Worauf sich die Befehle einer Überschrift beziehen: „n beendet“ mit Sessions, Ticket oder Feature. */
  function headingTarget(node: TreeRow['node']) {
    const fold = node.kind === 'fold' ? node : undefined
    return {
      fold,
      sessions: fold ? sessionsUnder(fold) : [],
      ticket: node.kind === 'ticket' ? node.ticket.path : undefined,
      feature: node.kind === 'feature' ? board.features.find(({ id }) => id === node.feature) : undefined
    }
  }

  /** „Neue Session hier starten“: am Ticket, am Feature oder ohne Verknüpfung. */
  function newSessionAt(node: TreeRow['node'], target: ReturnType<typeof headingTarget>): void {
    if (target.ticket) emit('new-ticket-session', target.ticket)
    else if (target.feature) emit('new-feature-session', target.feature.id)
    else if (node.kind === 'loose') emit('new-session')
  }

  function headingItems(row: TreeRow): MenuItem[] {
    const { node } = row
    const target = headingTarget(node)
    const { fold, sessions, ticket, feature } = target
    const state: TreeHeadingState = {
      kind: node.kind === 'hosted' || node.kind === 'session' || node.kind === 'shell' ? 'other' : node.kind,
      expanded: row.expanded,
      count: sessions.length,
      archiving: !!fold && deps.archivingFolds.value.has(fold.key),
      startBlocked: feature?.sunset ? t.value.workflow.features.menu.sunset : startup.sessionBlockText
    }
    return toMenuItems(menuEntries(treeHeadingCommands, t.value, state, api.host.id), {
      'tree-archive-all': () => fold && void deps.archiveAll(fold.key, sessions),
      'ticket-open': () => ticket && emit('open-ticket', ticket),
      'tree-new-session': () => newSessionAt(node, target),
      'tree-new-terminal': () => deps.newTerminal(node),
      'tree-toggle': () => deps.toggle(row)
    })
  }

  function showMenu(row: TreeRow, x: number, y: number, keyboard = false): void {
    deps.hideTip()
    deps.focusKey.value = row.node.key
    menu.value = { id: ++menuCount, key: row.node.key, x, y, keyboard }
  }

  function openMenuFromKeyboard(event: KeyboardEvent, row: TreeRow): void {
    event.preventDefault()
    const box = rowElement(row.node.key)?.getBoundingClientRect()
    showMenu(row, (box?.left ?? 0) + 24, box?.bottom ?? 0, true)
  }

  function closeMenu(restoreFocus: boolean): void {
    const key = menu.value?.key
    menu.value = undefined
    if (!restoreFocus) return
    if (rowOf(key)) deps.focusRow(key)
    // Ist die Zeile weg, dorthin, wo Strg+Umschalt+S den Fokus hinsetzt, sobald der Baum neu steht.
    else void nextTick(deps.focusTree)
  }

  return { menu, menuView, showMenu, openMenuFromKeyboard, closeMenu }
}
