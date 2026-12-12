/** Der ganze Vertrag zwischen Oberfläche und Hauptprozess, je Bereich. */
import type { HostInfo } from '../host'
import type { Language } from '../i18n'
import { app } from './app'
import { canvas } from './canvas'
import { clipboard } from './clipboard'
import { entriesOf, type ApiOf } from './define'
import { environments } from './environments'
import { explorer } from './explorer'
import { git } from './git'
import { inbox } from './inbox'
import { native } from './native'
import { newSession } from './new-session'
import { preview } from './preview'
import { search } from './search'
import { sessions } from './sessions'
import { settings } from './settings'
import { setup } from './setup'
import { shell } from './shell'
import { terminal } from './terminal'
import { workflow } from './workflow'

export const contract = {
  app,
  environments,
  sessions,
  native,
  newSession,
  terminal,
  shell,
  explorer,
  preview,
  canvas,
  search,
  clipboard,
  git,
  workflow,
  inbox,
  setup,
  settings
}

/** Jeder Eintrag des Vertrags, flach. */
export const contractEntries = entriesOf(contract)

/** Je Bereich des Vertrags seine API. */
export type ContractApi = { readonly [K in keyof typeof contract]: ApiOf<(typeof contract)[K]> }

/**
 * Was das Preload-Skript der Oberfläche unter `window.minimap` anbietet: je
 * Bereich des Vertrags seine API (`ApiOf`), gebaut von `createApi` (`./client`)
 * aus einem Transport, dazu `pathOfFile`. Nichts hier je Eintrag: Ein neuer
 * Eintrag im Vertrag erscheint von selbst.
 */
export type MinimapApi = ContractApi & {
  /** Das System, auf dem die App läuft. Steht beim Laden fest. */
  readonly host: HostInfo
  /** Die Sprache beim Laden des Fensters. Spätere Wechsel kommen über `app.onLanguageChanged`. */
  readonly language: Language
  /**
   * Wohin der Fehler eines Abonnenten eines Ereignisses geht. Ohne Angabe in
   * die Konsole des Preload-Skripts, die die Oberfläche nicht sieht.
   */
  onListenerError(handler: (error: unknown) => void): void
  /**
   * Der Pfad einer Datei, die aus dem System ins Fenster gezogen wurde. Leer,
   * wenn sie nicht aus dem Dateisystem kommt.
   */
  pathOfFile(file: File): string
}
