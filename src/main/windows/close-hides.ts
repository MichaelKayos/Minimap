/**
 * Schließen verbirgt das Fenster (ADR 0025, app-rahmen/79): Der Knopf zum
 * Schließen und Strg+W bzw. Cmd+W verbergen jedes Fenster für sich, statt es zu
 * zerstören. Seite, Terminals, Shells und Wächter laufen weiter; der Ordner
 * bleibt offen, für Autopilot und Inbox wie für das Menü des Trays. Gefragt wird
 * erst beim Beenden (`app/quit-flow.ts`).
 *
 * Wirklich geschlossen wird ein Fenster, wenn die App sich beendet, wenn
 * Schließen nicht verbirgt (ohne Tray, Ticket 81; mit der Einstellung „beenden“,
 * Ticket 80) und wenn die App es selbst schließt (`closeForReal`): beim Wechsel
 * der Umgebung und nach „Schließen“ in der Rückfrage zu einer abgestürzten Seite.
 *
 * Beim ersten Verbergen kommt einmal ein ruhiger Hinweis in der App, im nächsten
 * Fenster, das den Fokus bekommt: in einem anderen offenen oder im verborgenen,
 * sobald es wieder da ist. Kein Hinweis des Systems, kein Ton.
 */
import { app as appContract } from '../../shared/contract/app'
import { messages } from '../../shared/i18n/current'
import { publish } from '../page/publish'
import type { AppWindow } from '../ports/app-windows'

export interface CloseHidesParts {
  /** Ob Schließen gerade verbirgt; ändert sich zur Laufzeit (Tray, Einstellung). */
  hidesOnClose(): boolean
  /** Ob die App sich beendet: Dann schließen alle Fenster wirklich. */
  quitting(): boolean
  /** Ob der Hinweis schon kam; gemerkt in den Einstellungen (`closeHintShown`). */
  closeHint: { shown(): boolean; remember(): void }
  /** Unter macOS heißt der Ort des Symbols Menüleiste. */
  menuBar: boolean
}

export function createCloseHides({ hidesOnClose, quitting, closeHint, menuBar }: CloseHidesParts) {
  /** Fenster, die die App selbst schließt; die Fragen von heute gelten für sie. */
  const closing = new WeakSet<AppWindow>()
  /** Verborgen, der Hinweis steht noch aus: Er kommt beim nächsten Fokus. */
  let hintPending = false

  /** Verbirgt das nächste Schließen dieses Fensters? */
  const hides = (window: AppWindow): boolean => !quitting() && !closing.has(window) && hidesOnClose()

  function showHint(window: AppWindow): void {
    // Eine Seite, die noch lädt, hört noch nicht zu: Dann beim nächsten Fokus.
    if (!hintPending || window.page.isLoading()) return
    hintPending = false
    closeHint.remember()
    const t = messages().menu.tray
    publish(window.page, appContract.notice, { message: t.hidden, detail: t.hiddenDetail(menuBar), calm: true })
  }

  /** Vor jedem anderen Zuhörer für `close` anmelden: Wer danach fragt, prüft `hides`. */
  function watch(window: AppWindow): void {
    window.on('close', (event) => {
      if (!hides(window)) return
      event.preventDefault()
      window.hide()
      if (!closeHint.shown()) hintPending = true
    })
    window.on('focus', () => showHint(window))
  }

  return {
    watch,
    hides,
    /** Schließt wirklich, mit den Fragen von heute. */
    closeForReal(window: AppWindow): void {
      closing.add(window)
      window.close()
    },
    /** Das Schließen wurde abgebrochen: Das nächste verbirgt wieder. */
    keepOpen(window: AppWindow): void {
      closing.delete(window)
    }
  }
}
