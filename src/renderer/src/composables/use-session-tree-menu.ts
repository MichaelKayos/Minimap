import { computed, nextTick, ref, watch, type ComputedRef, type Ref } from 'vue'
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

type TreeRow = AnyTreeRow<Session>

/** Was der Baum (SessionTree.vue) dem Kontextmenü leiht: Zeilen, Fokus und seine Aktionen. */
interface TreeMenuDeps {
  rowOf: (key: string | undefined) => TreeRow | undefined
  rowElement: (key: string | undefined) => HTMLElement | undefined
  focusKey: Ref<string | undefined>
  focusRow: (key: string | undefined) => void
  focusTree: () => void
  hideTip: () => void
  searching: ComputedRef<boolean>
  labelOf: (row: TreeRow) => string
  openSession: (session: Session) => void
  toggle: (row: TreeRow) => void
  newTerminal: (node: TreeNode<Session>) => void
  archive: (session: Session, title: string) => Promise<void>
  archiveAll: (key: string, sessions: readonly Session[]) => Promise<void>
  archivingFolds: Ref<Set<string>>
  /** Was der Baum nach außen meldet (seine `emit`s). */
  emits: {
    openBeside: (session: Session) => void
    openTicket: (path: string) => void
    newTicketSession: (path: string) => void
    newFeatureSession: (id: string) => void
    newSession: () => void
  }
}

/**
 * Das Kontextmenü einer Zeile im Session-Baum: für eine Session wie auf der
 * Kachel, für eine Shell wie auf ihrer Kachel, für eine Überschrift ihre
 * Befehle (`treeHeadingCommands`). Mit der Maus oder der Tastatur geöffnet.
 */
export function useSessionTreeMenu(deps: TreeMenuDeps) {
  const { rowOf, rowElement, emits } = deps
  const dialogs = useDialogsStore()
  const sessionMenu = useSessionMenuStore()
  /** Neue Session und Fortsetzen sind aus, solange Claude Code nicht bereit ist (app-rahmen/32). */
  const startup = useStartupStore()
  const board = useWorkflowStateStore()
  const shellMenuItems = useShellMenu()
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
      'session-beside': () => emits.openBeside(session),
      'session-right-sidebar': () => sessionMenu.choose({ sessionId: session.id, action: 'session-right-sidebar' }),
      'session-rename': () => {
        // Der Dialog gibt den Fokus beim Schließen dorthin zurück, wo er beim Öffnen stand: auf die Zeile.
        rowElement(`s:${session.id}`)?.focus()
        dialogs.openRename(session)
      },
      'session-archive': () => void deps.archive(session, title),
      'session-ticket': () => ticket && emits.openTicket(ticket),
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

  function headingItems(row: TreeRow): MenuItem[] {
    const { node } = row
    const fold = node.kind === 'fold' ? node : undefined
    const sessions = fold ? sessionsUnder(fold) : []
    const ticket = node.kind === 'ticket' ? node.ticket.path : undefined
    const feature = node.kind === 'feature' ? board.features.find(({ id }) => id === node.feature) : undefined
    const state: TreeHeadingState = {
      kind: node.kind === 'hosted' || node.kind === 'session' || node.kind === 'shell' ? 'other' : node.kind,
      expanded: row.expanded,
      searching: deps.searching.value,
      count: sessions.length,
      archiving: !!fold && deps.archivingFolds.value.has(fold.key),
      startBlocked: feature?.sunset ? t.value.workflow.features.menu.sunset : startup.sessionBlockText
    }
    return toMenuItems(menuEntries(treeHeadingCommands, t.value, state, api.host.id), {
      'tree-archive-all': () => fold && void deps.archiveAll(fold.key, sessions),
      'ticket-open': () => ticket && emits.openTicket(ticket),
      'tree-new-session': () => {
        if (ticket) emits.newTicketSession(ticket)
        else if (feature) emits.newFeatureSession(feature.id)
        else if (node.kind === 'loose') emits.newSession()
      },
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
