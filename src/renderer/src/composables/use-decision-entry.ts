/**
 * Der Weg zur Seite „Entscheidungen“ ohne Klick in die Liste (agent-driven-interactions/07, bedienung.md):
 * „Gehe zu → Nächste Entscheidung“ (`next-decision`) öffnet reihum die nächste ausstehende Entscheidung. Bei einem
 * Textfeld im Fokus (`inTextField`: im Terminal, in jedem Feld, auch leer) und während einer Eingabekomposition nimmt
 * es die Taste nicht.
 *
 * Eine neu eintreffende Entscheidung öffnet die Seite nie von selbst (Q97): Bei einer Terminal-Session bleibt die App im
 * Terminal (Pro-Modus), im nativen Chat steht die Frage im Gespräch. Es ändert sich nur der Zähler.
 *
 * Im Bereich der Erweiterung gerufen (`decisionEntryFollowers` unter `followers` in `plugins/interactions`): Die Hörer
 * enden mit ihr.
 */
import { onScopeDispose } from 'vue'
import { followCommands } from '../menus/window-commands'
import { nextPending } from '../interactions/decision-list'
import { useInteractionsStore } from '../stores/interactions'
import { useViewStore } from '../stores/view'
import { useSidebarActions } from './use-sidebar-actions'

/** Felder, in die man nicht schreibt, auch wenn sie `input` sind. */
const NOT_TYPED = ['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color', 'file', 'image']

/**
 * Liegt der Fokus in einem Textfeld, auch einem leeren, oder im Terminal? Dann nimmt das Kürzel die Taste nicht
 * (Q60, bedienung.md „Keine Übernahme von Tastendrücken aus Textfeldern“).
 */
function inTextField(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false
  if (element.isContentEditable || element instanceof HTMLTextAreaElement) return true
  return element instanceof HTMLInputElement && !NOT_TYPED.includes(element.type)
}

export function useDecisionEntry() {
  const store = useInteractionsStore()
  const view = useViewStore()
  const actions = useSidebarActions()
  let composing = false
  const startComposing = () => (composing = true)
  const endComposing = () => (composing = false)
  // Ohne Fenster (Tests der Erweiterungen in Node) gibt es keine Komposition zu verfolgen.
  const target = typeof window === 'undefined' ? undefined : window
  target?.addEventListener('compositionstart', startComposing, true)
  target?.addEventListener('compositionend', endComposing, true)

  /** Die nächste ausstehende Entscheidung; nicht beim Schreiben und nicht während einer Komposition. */
  function next(): void {
    if (composing || inTextField(document.activeElement)) return
    const shown = view.page === 'decisions' ? store.chosen : undefined
    const target = nextPending(store.items, shown)
    if (!target) return
    store.choose(target.interactionId)
    if (view.page !== 'decisions') void actions.openPage('decisions')
  }

  onScopeDispose(() => {
    target?.removeEventListener('compositionstart', startComposing, true)
    target?.removeEventListener('compositionend', endComposing, true)
  })

  return { next }
}

/** Der Befehl `next-decision` aus Menü und Kürzel, gefolgt im Bereich der Erweiterung; abgeschaltet endet das Folgen. */
export function decisionEntryFollowers() {
  const entry = useDecisionEntry()
  return [
    {
      follow() {
        onScopeDispose(followCommands({ 'next-decision': entry.next }))
      }
    }
  ]
}
