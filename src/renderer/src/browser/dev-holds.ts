/**
 * Prototypen mit Dev-Browser (agent-driven-interactions/63): Ihre Ansichten laden nur nach „Übernehmen“ bzw.
 * `dev_refresh`. Eine neue geprüfte Fassung bieten die Nutzeransichten an („Neue Version verfügbar“), die übernommene
 * laden genau sie neu, gleich welcher Tab vorn ist. Der Store `browser-tabs` reicht Tabs und Änderung herein.
 */
import type { BrowserTab } from './tabs'

interface HoldParts {
  tabs: () => readonly BrowserTab[]
  patch(id: string, change: (tab: BrowserTab) => BrowserTab): void
  /** Lädt einen Tab neu und hält das Ergebnis am Tab fest. */
  reload(tabId: string): Promise<void>
}

export function createDevHolds({ tabs, patch, reload }: HoldParts) {
  const held = new Set<string>()
  /** Die Nutzeransichten des Prototyps (ohne Prüftab). */
  const userViews = (prototypeId: string) => tabs().filter((tab) => tab.prototypeId === prototypeId && !tab.check)
  /** Hängt der Tab an einem Prototyp mit Dev-Browser? */
  const holds = (tab: BrowserTab): boolean => tab.prototypeId !== undefined && held.has(tab.prototypeId)
  return {
    hold(prototypeId: string, on: boolean): void {
      if (on) held.add(prototypeId)
      else held.delete(prototypeId)
    },
    /**
     * Die Quelle eines gehaltenen Tabs änderte sich: Er lädt nicht von selbst, ein Prüftab gar nicht, eine Ansicht
     * zeigt „Neue Version verfügbar“. `true`, wenn der Tab gehalten ist und damit erledigt.
     */
    sourceChanged(tab: BrowserTab): boolean {
      if (!holds(tab)) return false
      if (!tab.check) patch(tab.id, (item) => ({ ...item, newVersion: true }))
      return true
    },
    offerVersion(prototypeId: string): void {
      for (const tab of userViews(prototypeId)) patch(tab.id, (item) => ({ ...item, newVersion: true }))
    },
    async reloadViews(prototypeId: string): Promise<void> {
      for (const tab of userViews(prototypeId)) if (tab.opened) await reload(tab.id)
    }
  }
}
