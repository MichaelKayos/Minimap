/** Der ganze Vertrag zwischen Oberfläche und Hauptprozess, je Bereich. */
import type { HostInfo } from '../host'
import type { Language } from '../i18n'
import type { TerminalData, TerminalExit, TerminalScreenRequest } from '../terminal'
import { app } from './app'
import { canvas } from './canvas'
import { clipboard } from './clipboard'
import type { ApiOf } from './define'
import { environments } from './environments'
import { explorer } from './explorer'
import { git } from './git'
import { go } from './go'
import { newSession } from './new-session'
import { preview } from './preview'
import { search } from './search'
import { sessions } from './sessions'
import { setup } from './setup'
import { terminal } from './terminal'
import { workflow } from './workflow'

export const contract = {
  app,
  environments,
  sessions,
  newSession,
  terminal,
  explorer,
  preview,
  canvas,
  search,
  clipboard,
  go,
  git,
  workflow,
  setup
}

/**
 * Was das Preload-Skript der Oberfläche unter `window.minimap` anbietet. Gebaut
 * von `createApi` (`./client`) aus einem Transport, dazu `pathOfFile`.
 */
export type MinimapApi = {
  readonly [K in Exclude<keyof typeof contract, 'app' | 'terminal'>]: ApiOf<(typeof contract)[K]>
} & {
  /** Das System, auf dem die App läuft. Steht beim Laden fest. */
  readonly host: HostInfo
  /** Die Sprache beim Laden des Fensters. Spätere Wechsel kommen über `app.onLanguageChanged`. */
  readonly language: Language
  /**
   * Erfüllt, sobald jeder Ereigniskanal beim Transport angemeldet ist. Anfragen
   * und Nachrichten warten selbst darauf; lehnt nicht ab.
   */
  ready(): Promise<void>
  /**
   * Wohin der Fehler eines Abonnenten eines Ereignisses geht. Ohne Angabe in
   * die Konsole des Preload-Skripts, die die Oberfläche nicht sieht.
   */
  onListenerError(handler: (error: unknown) => void): void
  readonly app: Omit<ApiOf<typeof app>, 'onLeaveRequested'> & {
    /**
     * Der Hauptprozess fragt, ob das Fenster schließen darf (`app.leaveRequested`).
     * Antwort mit `app.answerLeave`. Es gilt nur die letzte Anmeldung; ohne eine
     * antwortet der Client selbst mit Ja.
     */
    onLeaveRequested(listener: (requestId: number) => void): () => void
  }
  /**
   * Der Pfad einer Datei, die aus dem System ins Fenster gezogen wurde. Leer,
   * wenn sie nicht aus dem Dateisystem kommt.
   */
  pathOfFile(file: File): string
  /**
   * Je Session: Der Client ordnet diese Ereignisse zu, bevor sie an die
   * Abonnenten gehen. Je Session gilt nur die letzte Anmeldung.
   */
  readonly terminal: Omit<ApiOf<typeof terminal>, 'onData' | 'onReadScreen'> & {
    onData(sessionId: string, listener: (output: TerminalData) => void): () => void
    onSessionExit(sessionId: string, listener: (exit: TerminalExit) => void): () => void
    /** Antwort mit `terminal.sendScreen`. */
    onReadScreen(sessionId: string, listener: (request: TerminalScreenRequest) => void): () => void
  }
}
