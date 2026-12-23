/**
 * Wohin der Fokus geht, wenn eine Karte der Anfrage oder ein Eintrag der Liste mit dem fokussierten Knopf verschwindet
 * (agenten-zugriff/17, Impeccable-Kritik): erst ins Nächstliegende (der Eintrag daneben in derselben Liste), sonst zur
 * nächsten Karte, zum Wort in der Statusleiste, zur Überschrift der Hauptansicht. Nie ins Leere, nie aus einem Feld,
 * das der Nutzer nicht verlassen hat.
 */
import { nextTick, watch, type WatchSource } from 'vue'
import type { AccessHolder } from '../../../shared/agent-api/caller'
import type { WindowAccess, WindowGrant } from '../../../shared/agent-api/access-overview'
import { shownGrants } from '../agent-access/access-view'

const TARGETS = ['[data-access-request]', '[data-access-status] button', 'main h1[tabindex="-1"]'] as const

/** Lag der Fokus auf `body`, weil sein Element verschwunden ist, bekommt ihn `near` oder das erste vorhandene Ziel. */
export function focusAfterAccess(near?: HTMLElement | null): void {
  const active = document.activeElement
  if (active && active !== document.body) return
  const target =
    near?.isConnected === true
      ? near
      : TARGETS.map((selector) => document.querySelector<HTMLElement>(selector)).find(Boolean)
  target?.focus({ preventScroll: true })
}

/**
 * Für eine Antwort oder ein „Beenden“: Ändert sich danach `source` (der neue Stand kommt als Ereignis, oft vor dem
 * Ergebnis), folgt der Fokus nach `focusAfterAccess`, zuerst zu `near()`. Schlägt die Änderung fehl, bleibt alles,
 * wie es ist.
 */
export function useAccessRefocus(
  source: WatchSource,
  near: () => HTMLElement | null | undefined = () => undefined
): (work: Promise<boolean>) => Promise<void> {
  let refocus = false
  watch(source, async () => {
    if (!refocus) return
    refocus = false
    await nextTick()
    focusAfterAccess(near())
  })
  return async (work) => {
    refocus = true
    if (!(await work)) refocus = false
  }
}

/** Der Knopf „Beenden“ an der Stelle `index` der Liste in `root`, sonst der letzte; ohne Einträge nichts. */
export function endButtonNear(root: ParentNode | null | undefined, index: number): HTMLElement | undefined {
  const buttons = [...(root?.querySelectorAll<HTMLElement>('[data-access-list] li button') ?? [])]
  return buttons[Math.min(index, buttons.length - 1)]
}

/**
 * „Beenden“ eines Eintrags der Liste in `root` (Feld der Statusleiste, Abschnitt *Zugriff*): Der Fokus geht danach
 * auf den Eintrag, der an seine Stelle rückt, sonst weiter nach `focusAfterAccess`.
 */
export function useEndAccess(
  access: () => WindowAccess,
  revoke: (holder: AccessHolder) => Promise<boolean>,
  root: () => ParentNode | null
): { end: (grant: WindowGrant) => void; ending: (work: Promise<boolean>) => Promise<void> } {
  let endedAt = 0
  const ending = useAccessRefocus(access, () => endButtonNear(root(), endedAt))
  const end = (grant: WindowGrant): void => {
    endedAt = shownGrants(access().grants).findIndex((one) => one.holder === grant.holder)
    void ending(revoke(grant.holder))
  }
  return { end, ending }
}
