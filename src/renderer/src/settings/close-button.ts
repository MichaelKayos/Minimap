/**
 * „Knopf Schließen“, wie er gilt (ADR 0025, app-rahmen/81): Ohne Symbol im
 * Statusbereich schließt er immer wie „Beenden“; gespeichert bleibt die Wahl.
 */
import type { CloseButton } from '../../../shared/settings'

export function shownCloseButton(chosen: CloseButton, trayAvailable: boolean): CloseButton {
  return trayAvailable ? chosen : 'quit'
}
