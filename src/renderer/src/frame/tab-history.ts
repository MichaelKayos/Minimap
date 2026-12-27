/**
 * Zurück und Vor je Tab (app-rahmen/96, Plan `.scratch/app-rahmen/specs/tabs.md`, Entscheidung 8): Jeder Tab führt
 * seinen eigenen Verlauf im Speicher, wie ein Tab im Browser. Reine Logik ohne Vue: die Verläufe nach Tab-ID, was ein
 * Wechsel der Tabs für sie ist (`tabStep`) und was in den vorderen Tab zurückkommen kann (`restorableIn`). Den Stand
 * hält `stores/view-history.ts`; einen Verlauf selbst rechnet `view-history.ts`.
 */
import { frontTab, tabById, tabWith, type Tabs } from './tabs'
import { contentsOf, empty, historyView, viewKey, type History, type View } from './view-history'

/** Die Verläufe der offenen Tabs eines Fensters, nach Tab-ID. */
export type TabHistories = ReadonlyMap<number, History>

/** Der Verlauf des Tabs `tab`; ein Tab ohne Eintrag hat einen leeren. */
export const historyOf = (histories: TabHistories, tab: number): History => histories.get(tab) ?? empty

export function withHistory(histories: TabHistories, tab: number, history: History): TabHistories {
  if (histories.get(tab) === history) return histories
  return new Map(histories).set(tab, history)
}

/** Schließen verwirft den Verlauf eines Tabs: Es bleiben nur die Tabs `open`. */
export function keepTabs(histories: TabHistories, open: readonly number[]): TabHistories {
  const gone = [...histories.keys()].filter((tab) => !open.includes(tab))
  if (!gone.length) return histories
  return new Map([...histories].filter(([tab]) => open.includes(tab)))
}

/**
 * Was ein Wechsel für den Verlauf ist. `record`: Der vordere Tab zeigt etwas Neues oder ist neu, ein Schritt in
 * seinem Verlauf (ohne `view` kennt der Verlauf die Ansicht nicht, etwa die neue Session beim Start). `front`: Nur der
 * vordere Tab wechselte, kein Schritt. `workspace`: Ein Workspace kam in den Tab, `before` war seine Ansicht davor;
 * ohne sie ist der Tab neu.
 */
export type TabStep =
  | { type: 'record'; tab: number; view: View | undefined }
  | { type: 'front'; tab: number; view: View | undefined }
  | { type: 'workspace'; tab: number; before?: View; after: View }

/** Was der Wechsel von `before` zu `after` (ohne `before`: der Start) für den Verlauf des vorderen Tabs ist. */
export function tabStep(before: Tabs | undefined, after: Tabs, workspace: boolean): TabStep | undefined {
  const front = frontTab(after)
  if (!front) return undefined
  const prior = before && tabById(before, front.id)
  if (workspace) return { type: 'workspace', tab: front.id, ...(prior && { before: prior.view }), after: front.view }
  const view = historyView(front.view)
  if (!prior || prior.view !== front.view) return { type: 'record', tab: front.id, view }
  return { type: 'front', tab: front.id, view }
}

/**
 * Ob ein Eintrag in den vorderen Tab zurückkommen kann, ohne ihn zu verlassen (Zurück und Vor wirken nur dort): Eine
 * Seite kommt nicht in einen Workspace-Tab, der immer eine Anordnung zeigt, und nicht, wenn sie schon in einem anderen
 * Tab steht. Eine Anordnung nur, wenn einer ihrer Inhalte hier stehen darf; was ein anderer Tab hält, bleibt dort
 * (ein Zuhause, app-rahmen/94), sein Feld leer.
 */
export function restorableIn(tabs: Tabs, view: View): boolean {
  const front = frontTab(tabs)
  if (view.kind !== 'open') return front?.kind !== 'workspace' && !tabWith(tabs, viewKey(view), front?.id)
  const contents = contentsOf(view)
  return !contents.length || contents.some((content) => !tabWith(tabs, content, front?.id))
}
