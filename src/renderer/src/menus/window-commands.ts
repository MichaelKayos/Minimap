/**
 * Befehle des App-Menüs, die das Register ans Fenster schickt (`window: true` in
 * `shared/app-menu-commands.ts`, app-rahmen/49). Wer einen ausführt, meldet seine
 * Tabelle von Handlern hier an; Menü und Kürzel kommen als dasselbe Ereignis.
 */
import type { WindowCommandId } from '../../../shared/app-menu-commands'
import { execute, type Handlers } from '../../../shared/commands'
import { api } from '../app/api'

/** Führt die Befehle aus der Tabelle aus, sobald das Menü sie meldet. Gibt das Abmelden zurück. */
export function followCommands(handlers: Handlers<WindowCommandId, void>): () => void {
  return api.app.onCommandRequested((id) => void execute(handlers, id, undefined))
}
