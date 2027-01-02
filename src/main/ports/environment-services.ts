/**
 * Port „Dienste einer Umgebung“ (agenten-zugriff/54): der eine Weg, auf dem Handler und Fensterrouten zu einem Dienst
 * kommen, den eine Umgebung hält. Die Umgebung kommt als Wert, nie aus dem Aufrufer, einem Fenster oder einer
 * Verbindung. Umgesetzt in `src/main/environment/environment-services.ts`, gebaut in
 * `src/main/app/environment-service-parts.ts`; dort und in `KernelServices` kommt ein neuer Dienst dazu.
 */
import type { Caller, HeldCaller, Owner, PluginCaller } from '../../shared/agent-api/caller'
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { BoardDecisions } from './board-decisions'
import type { BoardFeatures } from './board-features'
import type { BoardFeed } from './board-feed'
import type { BoardLookup } from './board-lookup'
import type { BoardSettings } from './board-settings'
import type { BoardTickets } from './board-tickets'
import type { PathCaller } from './data-folder'
import type { Disposable } from './disposable'
import type { MarkdownIndex } from './markdown-index'
import type { FileSearch, TextSearches } from './searches'
import type { FileWatching } from './file-watching'
import type { ProjectKit } from './project-kit'
import type { ProjectMap } from './project-map'
import type { QuickAcceptance } from './quick-acceptance'
import type { RequirementsImport } from './requirements-import'
import type { ReviewReading } from './review-reading'
import type { ReviewWriting } from './review-writing'
import type { TicketImages } from './ticket-images'
import type { WorkflowAssistant } from './workflow-assistant'
import type { WorkflowReading } from './workflow-reading'
import type { WorkflowRuns } from './workflow-runs'
import type { WorkflowWriting } from './workflow-writing'

/** Die Dienste des Kerns mit ihrem Namen. */
export interface KernelServices {
  /** Die Tickets des Boards (workflow-board/67). */
  board: BoardTickets
  /** Abnehmen, zurückgeben und die unabhängige Prüfung schalten (workflow-board/86). */
  boardDecisions: BoardDecisions
  /** Features und Epics schreiben (workflow-board/80). */
  boardFeatures: BoardFeatures
  /** Board, Konfiguration und Vorlagen als Stand mit Änderungen (workflow-board/71). */
  boardFeed: BoardFeed
  /** Einzelne Fragen zu Ordnern, Vorlagen und Prüfverlauf (workflow-board/71). */
  boardLookup: BoardLookup
  /** Konfiguration, Vorlagen und Prüfverlauf schreiben (workflow-board/81). */
  boardSettings: BoardSettings
  /** Ordnern und Dateien folgen, je Abonnent (dateien/95). */
  fileWatching: FileWatching
  /** Laufende Suchen je Abonnent und der gemeinsame Markdown-Index (dateien/96). */
  fileSearch: FileSearch
  textSearch: TextSearches
  markdownIndex: MarkdownIndex
  /** Die Bilder, die Tickets verlinken (workflow-board/74). */
  images: TicketImages
  /** Das Projekt-Kit `.minimap/kit.mjs` (geteilte-domaene/11). */
  projectKit: ProjectKit
  /** Die Projektkarte (workflow-board/71). */
  projectMap: ProjectMap
  /** Der Import fremder Anforderungen mit den Quellen, die er hält (workflow-board/76). */
  requirementsImport: RequirementsImport
  /** Was zur Prüfung eines Tickets gespeichert ist: Belege, Rückgaben, Notizen, Auftrag (workflow-board/79). */
  reviewReading: ReviewReading
  /** Belege, Notizen, Prüfablauf, Auftrag und Bugs einer Prüfung schreiben (workflow-board/82). */
  reviewWriting: ReviewWriting
  /** Die schnelle Abnahme mit den Rücknahmen, die sie noch hält (workflow-board/75). */
  quickAcceptance: QuickAcceptance
  /** Der Assistent der Workflows, ein Lauf zum Modell ohne Dialog (workflow-board/83). */
  workflowAssistant: WorkflowAssistant
  /** Bibliothek, Fassungen und Export der Workflows und ihr Zustand als Skill (workflow-board/73). */
  workflowReading: WorkflowReading
  /** Workflows anlegen, ändern, veröffentlichen und löschen (workflow-board/85). */
  workflowWriting: WorkflowWriting
  /** Die Workflow-Läufe mit ihrem Monitor, der mit der offenen Umgebung entsteht (workflow-board/77). */
  workflowRuns: WorkflowRuns
}

/** Wer fragt: ein Aufrufer des Tors, eine Erweiterung (`plugin`) mit ihrer Kennung (agenten-zugriff/48). */
export type ServiceCaller = Pick<Exclude<Caller, PluginCaller>, 'kind'> | Pick<PluginCaller, 'kind' | 'id'>

/**
 * Wer vor einem Dienst steht. Für eine Regel über Dateien reicht die Art (`PathCaller`); wer etwas für genau diesen
 * Aufrufer hält, liest seine Kennung: die von Agent, Client oder Erweiterung, beim Besitzer die seines Fensters.
 */
export type ServiceViewer = PathCaller | HeldCaller | Owner | { readonly kind: 'extension'; readonly id: string }

/** Für wen und für welche Umgebung; ohne Umgebung gibt es nur, was für das ganze Profil gilt (E217). */
export interface ServiceTarget {
  readonly caller: ServiceCaller
  readonly environment: AbsolutePath | undefined
}

/**
 * Warum es keinen Dienst gibt; das Tor kennt beide Gründe für jede Operation. `environment-not-open`: Der Aufrufer nennt
 * keine Umgebung, oder eine Erweiterung nennt eine, die nicht offen ist. `extension-off`: Diese Erweiterung ist aus.
 */
export type NoService = Refused<'environment-not-open' | 'extension-off'>

/**
 * Ein Dienst, wie ihn sich alle Aufrufer einer Umgebung teilen. Heraus kommt nur, was `for` für einen Aufrufer ergibt: Was
 * Dateien liest oder nennt, geht dort über `agentView(files, caller)`. Was der Dienst selbst hält, sehen alle; darin
 * steht darum kein Name und kein Inhalt aus Minimaps Datenordner (agenten-zugriff/65).
 */
export interface SharedService<T> extends Partial<Disposable> {
  for(caller: ServiceViewer): T
}

/**
 * Wie ein Dienst entsteht: beim ersten Aufruf, einmal je Umgebung oder einmal für das ganze Profil. `fromOpening`: schon
 * mit dem Öffnen der Umgebung, weil er auch arbeitet, wenn niemand ihn ruft.
 */
type ServiceDefinition<T> =
  | {
      readonly wholeProfile?: false
      readonly fromOpening?: true
      create(environment: AbsolutePath): SharedService<T>
    }
  | { readonly wholeProfile: true; create(): SharedService<T> }

export type ServiceDefinitions<Services> = { readonly [Name in keyof Services]: ServiceDefinition<Services[Name]> }

export interface EnvironmentServices<Services = KernelServices> {
  /**
   * Ruft `run` mit dem Dienst dieser Umgebung. Er endet mit ihr, nicht mit einem Fenster. Ist sie nicht offen, lebt er nur
   * für die Aufrufe, die ihn gerade halten; ob ein Aufrufer mit Token dort antworten darf, entscheidet das Tor.
   */
  use<Name extends keyof Services, Result>(
    name: Name,
    target: ServiceTarget,
    run: (service: Services[Name]) => Promise<Result>
  ): Promise<Result | NoService>
  /** Dasselbe für einen Strom: Der Aufruf hält den Dienst, bis `signal` abbricht. */
  until<Name extends keyof Services>(signal: AbortSignal, name: Name, target: ServiceTarget): Services[Name] | NoService
}
