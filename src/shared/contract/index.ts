/** Der ganze Vertrag zwischen Oberfläche und Hauptprozess, je Bereich. */
import type { HostInfo } from '../host'
import type { Language } from '../i18n'
import { app } from './app'
import { browser } from './browser'
import { autopilot } from './autopilot'
import { canvas } from './canvas'
import { workflowAssistant } from './workflow-assistant'
import { interviews } from './interviews'
import { ideation } from './ideation'
import { personas } from './personas'
import { researchPool } from './research-pool'
import { clipboard } from './clipboard'
import { entriesOf, type ApiOf } from './define'
import { environments } from './environments'
import { explorer } from './explorer'
import { git } from './git'
import { gitActions } from './git-actions'
import { gitBar } from './git-bar'
import { inbox } from './inbox'
import { inboxExchange } from './inbox-exchange'
import { inboxArtifacts } from './inbox-artifacts'
import { inboxJobs } from './inbox-jobs'
import { inboxAccess } from './inbox-access'
import { monitor } from './monitor'
import { newSession } from './new-session'
import { native } from './native'
import { extensions } from './extensions'
import { preview } from './preview'
import { providers } from './providers'
import { recent } from './recent'
import { search } from './search'
import { sessions } from './sessions'
import { settings } from './settings'
import { setup } from './setup'
import { shell } from './shell'
import { studio } from './studio'
import { studioNotes } from './studio-notes'
import { studioHandoffs } from './studio-handoffs'
import { studioCheck } from './studio-check'
import { terminal } from './terminal'
import { workflow } from './workflow'
import { workflowRuns } from './workflow-runs'
import { workflows } from './workflows'

export const contract = {
  browser,
  extensions,
  app,
  environments,
  sessions,
  native,
  providers,
  newSession,
  terminal,
  shell,
  explorer,
  preview,
  canvas,
  search,
  workflowAssistant,
  interviews,
  ideation,
  personas,
  researchPool,
  clipboard,
  git,
  gitActions,
  gitBar,
  workflow,
  workflows,
  workflowRuns,
  inbox,
  inboxAccess,
  inboxArtifacts,
  inboxExchange,
  inboxJobs,
  setup,
  settings,
  studio,
  studioNotes,
  studioHandoffs,
  studioCheck,
  autopilot,
  recent,
  monitor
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
