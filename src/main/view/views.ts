/**
 * Die Ansicht je Fenster im Hauptprozess (agenten-zugriff/05): Jedes Fenster meldet über `view.changed`,
 * was es zeigt, und den Schalter „Seite mitsenden“. Hier liegt je Fensterverbindung der letzte Stand;
 * die Sichtbarkeit entsteht erst beim Lesen, weil ein Fenster im Tray nichts mehr meldet. Mit dem
 * Bereich der Verbindung endet der Stand. `view.show` und `view.windows` (Ticket 08) lesen hier.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { ViewReport, ViewSubject, Visibility, WindowReference } from '../../shared/agent-api/view'
import { whichWindow, type WhichWindow } from '../../shared/agent-api/which-window'
import type { WindowConnection } from '../ports/connection'
import type { WindowRegistry } from '../ports/window-registry'
import type { ScopeOf } from '../page/connection-scope'
import { visibilityOf } from './visibility'

/** Der letzte Stand eines Fensters, wie `view.show` ihn braucht. */
export interface ViewState {
  window: WindowReference
  environment: AbsolutePath
  visibility: Visibility
  /** ISO-Zeit der letzten Meldung der Oberfläche. */
  observedAt: string
  subject: ViewSubject
  panes?: ViewSubject[]
  /** Der Schalter „Seite mitsenden“ dieses Fensters (Q2): aus, liest kein eigener Agent die Ansicht. */
  included: boolean
}

interface Entry {
  pageId: number
  environment: AbsolutePath
  report: ViewReport
  observedAt: string
}

interface ViewParts {
  registry: Pick<WindowRegistry, 'environmentOf' | 'windowPresence'>
  scopeOf: ScopeOf
  /** Die Uhr für `observedAt`; nur Tests geben eine andere. */
  now?: () => Date
}

export function createViews({ registry, scopeOf, now = () => new Date() }: ViewParts) {
  const entries = new Map<string, Entry>()
  /** Je Fenster, wann es zuletzt den Fokus bekam, als wachsende Zahl; übersteht das Neuladen. */
  const focusOrder = new Map<string, number>()
  let focusCount = 0

  /** Mit dem Bereich endet der Stand; schließt das Fenster (kein Neuladen), auch sein Platz in der Folge. */
  function endWithScope(page: WindowConnection): void {
    const scope = scopeOf(page)
    scope.own({
      dispose: () => {
        entries.delete(page.id)
        if (!scope.reloading) focusOrder.delete(page.id)
      }
    })
  }

  function changed(page: WindowConnection, report: ViewReport): void {
    const environment = registry.environmentOf(page)?.path
    if (!environment) return
    const known = entries.has(page.id)
    entries.set(page.id, { pageId: page.pageId, environment, report, observedAt: now().toISOString() })
    if (!known) endWithScope(page)
    if (registry.windowPresence(page.pageId)?.focused) focused(page)
  }

  function focused(page: Pick<WindowConnection, 'id'>): void {
    focusOrder.set(page.id, ++focusCount)
  }

  function stateOf(id: string, entry: Entry): ViewState {
    const { subject, panes, included } = entry.report
    return {
      window: { kind: 'window', windowId: id },
      environment: entry.environment,
      visibility: visibilityOf(registry.windowPresence(entry.pageId)),
      observedAt: entry.observedAt,
      subject,
      ...(panes ? { panes } : {}),
      included
    }
  }

  /** Der letzte Stand des Fensters; `undefined`, solange es nichts gemeldet hat oder nicht mehr offen ist. */
  function snapshotOf(windowId: string): ViewState | undefined {
    const entry = entries.get(windowId)
    return entry ? stateOf(windowId, entry) : undefined
  }

  /** Die Fenster der Umgebung mit Stand, das zuletzt fokussierte zuerst; das mit dem Fokus gilt als jüngstes. */
  function windowsOf(environment: AbsolutePath): ViewState[] {
    return candidates()
      .filter((one) => one.environment === environment)
      .sort((a, b) => b.focusedAt - a.focusedAt)
      .flatMap(({ windowId }) => snapshotOf(windowId) ?? [])
  }

  function candidates() {
    return [...entries].map(([id, entry]) => ({
      windowId: id,
      environment: entry.environment,
      focusedAt: registry.windowPresence(entry.pageId)?.focused ? Infinity : (focusOrder.get(id) ?? 0)
    }))
  }

  /** Welches Fenster ein Aufrufer der Umgebung meint (Q11, E6): genannt, sonst das zuletzt fokussierte. */
  function windowFor(environment: AbsolutePath, windowId?: string): WhichWindow {
    return whichWindow(environment, candidates(), windowId)
  }

  /** Die Nummer der Seite eines Fensters mit Stand, für die Aufnahme des Blicks (agenten-zugriff/09). */
  function pageOf(windowId: string): number | undefined {
    return entries.get(windowId)?.pageId
  }

  return { changed, focused, snapshotOf, windowsOf, windowFor, pageOf }
}

/** Die Ansicht der Fenster, wie `createViews` sie anlegt. */
export type Views = ReturnType<typeof createViews>
