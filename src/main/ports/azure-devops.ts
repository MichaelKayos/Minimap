/**
 * Port „Azure DevOps“ (azure-devops/02, ADR 0057): benannte lesende Vorgänge an einem Projekt. Es gibt keinen freien
 * Aufruf und keinen schreibenden; ein neuer Vorgang bekommt hier seinen Namen und im Adapter seine festen Argumente.
 * Aufrufer geben nur eine Verbindung weiter, die der Nutzer auf diesem Rechner bestätigt hat.
 */
import type { AzureConnection } from '../../shared/azure-devops/connection'
import type { AzureReason } from '../../shared/azure-devops/reasons'
import type { AzureTeam, TeamScope } from '../../shared/azure-devops/teams'

export type AzureAnswer<T> = { value: T } | { reason: AzureReason }

/** Das Projekt, wie der Dienst es nennt. */
export interface AzureProject {
  id: string
  name: string
}

/** Eine Art von Work Item mit der Kategorie jedes Zustands (`Proposed`, `InProgress`, `Resolved`, `Completed`, `Removed`). */
export interface WorkItemType {
  name: string
  states: { name: string; category: string }[]
}

/** Ein mehrzeiliges Feld; ohne `format` nannte der Dienst keines. */
export interface WorkItemText {
  text: string
  format?: 'html' | 'markdown' | undefined
}

/** Die mehrzeiligen Felder, die eine Datei enthält. Nicht jeder Prozess hat jedes. */
export type WorkItemTextField = 'description' | 'reproSteps' | 'criteria'

/** Ein Work Item, wie der Dienst es liefert: Alle Texte sind fremd und ungefiltert. */
export interface WorkItem {
  id: number
  revision: number
  title: string
  type: string
  state: string
  parent?: number | undefined
  /** Nur der Anzeigename; auch er kann eine Mailadresse sein. */
  assigned?: string | undefined
  iteration?: string | undefined
  area?: string | undefined
  texts: Partial<Record<WorkItemTextField, WorkItemText>>
}

/** Wo ein Work Item gerade steht. Was der Dienst nicht nennt, fehlt. */
export interface WorkItemStanding {
  id: number
  revision?: number | undefined
  /** Ein Work Item kann in ein anderes Projekt umziehen; dessen Zustände bedeuten dort vielleicht etwas anderes. */
  project?: string | undefined
  type?: string | undefined
  state?: string | undefined
}

export type AzurePullRequestStatus = 'active' | 'completed' | 'abandoned'

/** Ein Pull Request, wie der Dienst ihn liefert: Alle Texte sind fremd und ungefiltert. */
export interface AzurePullRequest {
  number: number
  title: string
  /** In der Liste auf 400 Zeichen gekürzt. */
  description: string
  status: AzurePullRequestStatus
  draft: boolean
  /** Volle Namen, etwa `refs/heads/main`. */
  source: string
  target: string
  head?: string | undefined
  /** Spitze des Ziels beim letzten Merge-Versuch, nicht die jetzige. */
  mergedInto?: string | undefined
  closedAt?: string | undefined
  author: AzurePerson
  reviewers: { id: string; vote: number }[]
  labels: string[]
  /** Der probeweise Merge aus Quelle und Ziel; darauf laufen die Pipelines des PRs. */
  mergeCommit?: string | undefined
  /**
   * Stand des Merges beim Dienst (`queued`, `succeeded`, `conflicts`, `rejectedByPolicy`, `failure`, `notSet`), auch des
   * probeweisen: `queued` belegt nicht, dass jemand abschließt.
   */
  mergeStatus?: string | undefined
  repository: string
  repositoryId?: string | undefined
  project?: string | undefined
  /** Der Quell-Branch liegt in einem Fork. */
  fork: boolean
}

/** Unbekannte Werte des Dienstes in `status`, `result` und `state` bleiben, wie sie sind. */
export interface AzurePolicy {
  name: string
  status: string
  required: boolean
  /** Der Lauf, auf den sich die Policy bezieht; der Dienst nennt ihn nicht immer. */
  runId?: number | undefined
}

export interface AzureRun {
  id: number
  pipeline: { id: number; name: string }
  status: string
  result?: string | undefined
  commit?: string | undefined
  repositoryId?: string | undefined
}

export interface AzureStatus {
  id: number
  name: string
  state: string
  /** Der Push, für den er gilt; ohne Angabe gilt er für den ganzen PR. */
  iteration?: number | undefined
}

/** So viele Policies eines PRs liest ein Aufruf höchstens; bei voller Zahl kann etwas fehlen. */
export const POLICIES_AT_ONCE = 100
/** Läufe zählen über alle Pushes des PRs, darum mehr als bei den Policies. */
export const RUNS_AT_ONCE = 1000

/** `name` kann eine Mailadresse sein. */
export interface AzurePerson {
  id: string
  name: string
}

export interface AzureThread {
  id: number
  /** Ein offener Thread; ohne Zustand vom Dienst `false`. */
  open: boolean
  /** Der Kommentar am Anfang, auf den eine Antwort sich bezieht. Ist er gelöscht, fehlt er in `comments`. */
  root: number
  /** `Datei:Zeile` oder nur die Datei; fehlt bei einem allgemeinen Thread. */
  place?: string | undefined
  /** Ohne die Meldungen des Systems und ohne Gelöschtes. */
  comments: { id: number; author: AzurePerson; text: string }[]
}

/** So viele Pull Requests liest ein Aufruf von `pullRequests` höchstens. */
export const PULL_REQUESTS_AT_ONCE = 100

/** So viele Work Items liest ein Aufruf von `workItems` oder `workItemStandings` höchstens. */
export const WORK_ITEMS_AT_ONCE = 200

export interface AzureDevOps {
  /** Die Probe: Gibt es das Projekt, und darf der angemeldete Nutzer es lesen? */
  project(connection: AzureConnection, signal: AbortSignal): Promise<AzureAnswer<AzureProject>>
  /** Die Arten von Work Items des Projekts mit ihren Zuständen. */
  workItemTypes(connection: AzureConnection, signal: AbortSignal): Promise<AzureAnswer<WorkItemType[]>>
  /**
   * Die Nummern der Work Items, deren Zustand je Art nicht als `Completed` oder `Removed` gilt, aufsteigend und höchstens
   * `limit`; kommen `limit` zurück, kann es mehr geben.
   */
  openWorkItemIds(
    connection: AzureConnection,
    types: readonly WorkItemType[],
    limit: number,
    signal: AbortSignal
  ): Promise<AzureAnswer<number[]>>
  /** Welche der mehrzeiligen Felder das Projekt kennt: Nur nach diesen fragt `workItems`. */
  workItemTextFields(connection: AzureConnection, signal: AbortSignal): Promise<AzureAnswer<WorkItemTextField[]>>
  /**
   * Diese Work Items (höchstens `WORK_ITEMS_AT_ONCE`) mit den Feldern `texts`; ist eines nicht lesbar, scheitert der
   * Aufruf. Was der Dienst zu einem Feld sagt, das es nicht gibt, ist nicht dokumentiert.
   */
  workItems(
    connection: AzureConnection,
    ids: readonly number[],
    texts: readonly WorkItemTextField[],
    signal: AbortSignal
  ): Promise<AzureAnswer<WorkItem[]>>
  /**
   * Wo diese Work Items stehen (höchstens `WORK_ITEMS_AT_ONCE`). Ein gelöschtes oder für den Nutzer nicht lesbares fehlt
   * in der Antwort, ohne dass der Aufruf scheitert: Fehlen heißt nie „erledigt“.
   */
  workItemStandings(
    connection: AzureConnection,
    ids: readonly number[],
    signal: AbortSignal
  ): Promise<AzureAnswer<WorkItemStanding[]>>
  /** Die Teams des Projekts, höchstens `limit`; kommen `limit` zurück, kann es mehr geben. */
  teams(
    connection: AzureConnection,
    limit: number,
    signal: AbortSignal
  ): Promise<AzureAnswer<Pick<AzureTeam, 'id' | 'name'>[]>>
  /** Was zum Backlog eines Teams gehört; `null`, wenn das Projekt seine Teams nicht nach Bereichen trennt. */
  teamScope(connection: AzureConnection, team: string, signal: AbortSignal): Promise<AzureAnswer<TeamScope | null>>
  /** Eine Seite mit höchstens `PULL_REQUESTS_AT_ONCE`, ab `skip`; mit `between` nur von diesem Branch in jenen. */
  pullRequests(
    connection: AzureConnection,
    repository: string,
    page: { status: AzurePullRequestStatus; skip: number; between?: { source: string; target: string } },
    signal: AbortSignal
  ): Promise<AzureAnswer<AzurePullRequest[]>>
  /** Mit voller Beschreibung. Die Nummer gilt für die ganze Organisation: Repository und Projekt prüft der Aufrufer. */
  pullRequest(connection: AzureConnection, number: number, signal: AbortSignal): Promise<AzureAnswer<AzurePullRequest>>
  pullRequestThreads(
    connection: AzureConnection,
    repository: string,
    number: number,
    signal: AbortSignal
  ): Promise<AzureAnswer<AzureThread[]>>
  pullRequestPolicies(
    connection: AzureConnection,
    number: number,
    signal: AbortSignal
  ): Promise<AzureAnswer<AzurePolicy[]>>
  /** Läufe zu den Merge-Commits des PRs, der neueste zuerst. */
  pullRequestRuns(connection: AzureConnection, number: number, signal: AbortSignal): Promise<AzureAnswer<AzureRun[]>>
  /** Externe Status. */
  pullRequestStatuses(
    connection: AzureConnection,
    repository: string,
    number: number,
    signal: AbortSignal
  ): Promise<AzureAnswer<AzureStatus[]>>
  /** Die Nummer des letzten Pushs; `null` ohne einen. */
  pullRequestIteration(
    connection: AzureConnection,
    repository: string,
    number: number,
    signal: AbortSignal
  ): Promise<AzureAnswer<number | null>>
  /** Spitze eines Branches; `null`, wenn es ihn nicht gibt. */
  branchTip(
    connection: AzureConnection,
    repository: string,
    branch: string,
    signal: AbortSignal
  ): Promise<AzureAnswer<string | null>>
  /** Das Konto von `az login`, mit dem auch die übrigen Vorgänge laufen; ein Grund, wenn das nicht belegt ist (nur ein Token). */
  account(connection: AzureConnection, signal: AbortSignal): Promise<AzureAnswer<AzurePerson>>
}

/** Ob ein Work Item mit diesem Zustand erledigt ist; ein unbekannter Zustand gilt als offen. */
export const isClosedCategory = (category: string | undefined): boolean =>
  category === 'Completed' || category === 'Removed'

/** Die Adresse von `origin` im Ordner `root`; `undefined`, wenn es keine gibt. */
export type ReadOriginUrl = (root: string) => Promise<string | undefined>
