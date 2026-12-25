import { ref, watch, type Ref } from 'vue'
import type { Session } from '../../../shared/session'
import { canOpen } from '../sessions/session-facts'
import { describedByIds, failureStale, movedSessionId, rowOpenAction } from '../sessions/session-tree-rows'
import {
  renamedKeys,
  shellKey,
  type TreeNode as AnyTreeNode,
  type TreeRow as AnyTreeRow
} from '../sessions/session-tree'

type TreeNode = AnyTreeNode<Session>
type TreeRow = AnyTreeRow<Session>
type SessionRow = TreeRow & { node: Extract<TreeNode, { kind: 'session' }> }

/** Was Öffnen im Baum braucht; die Komponente reicht Stores, Ereignisse und den Baum herein. */
interface TreeOpenServices {
  sessions: () => readonly Session[] | undefined
  /** Hängt schon ein Terminal an der Session? Dann geht sie auch ohne bekannten Ort auf. */
  attached: (id: Session['id']) => boolean
  open: (session: Session) => void
  /** Mod+Klick und Mittelklick (app-rahmen/92): die Session oder das Terminal in einem neuen Tab. */
  openInNewTab: (target: { session: Session } | { shell: string }) => void
  /** Öffnet der Klick in einem neuen Tab (`useNewTabClick`)? */
  newTabClick: (event: MouseEvent) => boolean
  /** Zeigt ein Terminal allein im losen Tab; wahr, wenn es dort steht. */
  showShell: (id: string) => Promise<boolean>
  closeDrawer: () => void
  openShellHere: () => void
  focusKey: Ref<string | undefined>
  focusRow: (key: string | undefined) => void
  setOpen: (node: TreeNode, open: boolean) => void
  toggle: (row: TreeRow) => void
  hideTip: () => void
  /** Die Zeile, deren Tooltip gerade steht. */
  tipKey: () => string | undefined
  /** Bekommt eine Session eine neue ID, zieht der Baum mit um (Fokus, Zugeklapptes, Menü, Tooltip). */
  carry: (renamed: ReadonlyMap<string, string>) => void
}

/**
 * Öffnen aus dem Session-Baum (infrastructure/24): Eine Session geht im Vollbild auf, ein Terminal
 * allein im losen Tab, Überschriften klappen auf und zu. Lässt sich eine Session nicht
 * öffnen, zeigt ihre Zeile den Grund (`failedId`), bis sie weg ist oder sich öffnen lässt;
 * `failures` zählt mit, damit Vorleser auch einen wiederholten Fehlschlag melden. Bekommt
 * eine Session eine neue ID (Fortsetzen, `/bg`), wandert die alte in `replaces`; der Fehler
 * ihrer Zeile zieht mit um wie alles andere (`carry`).
 */
export function useSessionTreeOpen(services: TreeOpenServices) {
  const { focusKey } = services
  const failedId = ref<string>()
  const failures = ref(0)

  function openSession(session: Session, newTab = false): void {
    services.hideTip()
    if (!canOpen(session) && !services.attached(session.id)) {
      failedId.value = session.id
      failures.value++
      services.focusRow(`s:${session.id}`)
      return
    }
    failedId.value = undefined
    focusKey.value = `s:${session.id}`
    if (newTab) services.openInNewTab({ session })
    else services.open(session)
  }

  /** Ein Terminal aus dem Baum öffnet sich allein im losen Tab. */
  function openShell(id: string): void {
    services.hideTip()
    failedId.value = undefined
    focusKey.value = shellKey(id)
    void services.showShell(id).then((shown) => shown && services.closeDrawer())
  }

  function newTerminal(node: TreeNode): void {
    services.setOpen(node, true)
    services.openShellHere()
    services.closeDrawer()
  }

  /** „Erneut versuchen“: Kennt Minimap den Ort inzwischen, geht sie auf. */
  function retry(sessionId: Session['id']): void {
    const session = services.sessions()?.find(({ id }) => id === sessionId)
    if (session) openSession(session)
    else failedId.value = undefined
  }

  /** Öffnet, was `rowOpenAction` für die Zeile sagt. */
  function openRow(row: TreeRow, onChevron: boolean): void {
    const action = rowOpenAction(row.node, onChevron)
    if (action.kind === 'session') openSession(action.session)
    else if (action.kind === 'shell') openShell(action.id)
    else services.toggle(row)
  }

  /** Enter auf einer Zeile. */
  function activate(row: TreeRow): void {
    openRow(row, false)
  }

  /**
   * Mod+Klick oder Mittelklick auf eine Session oder ein Terminal: ein neuer Tab statt des losen (app-rahmen/92).
   * Wahr, wenn der Klick dafür war; Überschriften klappen davon nicht.
   */
  function openedInNewTab(row: TreeRow, event: MouseEvent): boolean {
    if (!services.newTabClick(event)) return false
    const { node } = row
    if (node.kind === 'session') {
      openSession(node.session, true)
      return true
    }
    if (node.kind !== 'shell') return event.button === 1
    services.hideTip()
    failedId.value = undefined
    focusKey.value = shellKey(node.shell.id)
    services.openInNewTab({ shell: node.shell.id })
    return true
  }

  /** Ein Klick; der Pfeil einer Session klappt nur. */
  function clicked(row: TreeRow, event: MouseEvent): void {
    focusKey.value = row.node.key
    const chevron = !!(event.target as Element).closest('.chevron')
    if (!chevron && openedInNewTab(row, event)) return
    openRow(row, chevron)
  }

  /** Der Mittelklick kommt als `auxclick`, nicht als `click`. */
  function auxclicked(row: TreeRow, event: MouseEvent): void {
    if (event.button !== 1) return
    event.preventDefault()
    focusKey.value = row.node.key
    openedInNewTab(row, event)
  }

  /** Ist die Session weg oder lässt sie sich inzwischen öffnen, gilt ihr Fehler nicht mehr. */
  function dropStaleFailure(sessions: readonly Session[] | undefined): void {
    if (failureStale(failedId.value, sessions)) failedId.value = undefined
  }

  watch(services.sessions, (sessions) => {
    const renamed = renamedKeys(sessions ?? [])
    if (renamed.size) {
      services.carry(renamed)
      failedId.value = movedSessionId(failedId.value, renamed)
    }
    dropStaleFailure(sessions)
  })

  /** Zeigt die Zeile darunter, warum sich ihre Session nicht öffnen ließ? */
  const failedHere = (row: TreeRow): row is SessionRow =>
    row.node.kind === 'session' && failedId.value === row.node.session.id

  /** Was die Zeile beschreibt: ihr Tooltip und, wenn sie nicht aufging, der Grund. */
  function describedBy(row: TreeRow): string | undefined {
    return describedByIds(services.tipKey() === row.node.key, failedHere(row))
  }

  return {
    describedBy,
    failedId,
    failures,
    openSession,
    openShell,
    newTerminal,
    retry,
    activate,
    clicked,
    auxclicked,
    dropStaleFailure,
    failedHere
  }
}
