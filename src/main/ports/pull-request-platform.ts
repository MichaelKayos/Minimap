import type { PrRemote } from '../../shared/pr-remote'
import type { PrPlatform } from '../../shared/pr-platform'
import type { PrInspection, PullRequest } from '../../shared/pull-requests'
import type { PrReply, PrWrite } from './pull-request-git'

/** `login` zeigt die Rückfrage; `account` ist die Kennung, wo `login` nur ein Anzeigename ist (Azure DevOps). */
export interface PrAccount {
  login: string
  account?: string
}

/**
 * Was eine Plattform für Pull Requests kann (ADR 0058). Der Git-Adapter prüft vorher den lokalen Stand und `origin`;
 * die Plattform prüft unmittelbar vor dem Schreiben Konto, Repository und Commit. Aufrufer kennen weder Programmaufrufe
 * noch Rohantworten.
 */
export interface PullRequestPlatform {
  readonly kind: PrPlatform['kind']
  /** Das Repository zu einer Adresse von `origin`; `undefined`, wenn sie nicht zu dieser Plattform gehört. */
  repositoryOf(url: string): string | undefined
  /** So lang darf eine Beschreibung sein, in UTF-16-Einheiten; ohne Angabe nennt die Plattform keine Grenze. */
  readonly descriptionLimit?: number
  /** Dasselbe für den Titel. */
  readonly titleLimit?: number
  /** Das angemeldete Konto, bei jedem Aufruf neu gelesen; ein Grund ohne belegte Anmeldung. `signal` beendet auch das Programm. */
  account(signal?: AbortSignal): Promise<PrReply<PrAccount>>
  /**
   * `signal` beendet auch das Programm der Plattform. `numbers`: gekoppelte PRs, die einzeln nachzulesen sind, wenn die
   * Liste sie nicht enthält.
   */
  list(
    repository: string,
    signal?: AbortSignal,
    numbers?: readonly number[]
  ): Promise<PrReply<{ items: PullRequest[]; login: string | null }>>
  inspect(
    repository: string,
    pr: PullRequest,
    local?: PrInspection,
    signal?: AbortSignal
  ): Promise<PrReply<PrInspection>>
  /** Legt aus dem gepushten Branch einen Entwurf an. */
  publish(repository: string, pr: PullRequest, action: PrWrite): Promise<PrReply<PullRequest>>
  /** Ein Wert heißt: Die Plattform nennt den PR gemergt. */
  merge(repository: string, pr: PullRequest, action: PrWrite): Promise<PrReply<PullRequest>>
  pair(pr: PullRequest, request: Extract<PrRemote, { op: 'pair' }>): Promise<PrReply<PullRequest>>
  /** Kommentieren sowie Beschreibung holen (`pull`) und senden (`push`). */
  interact(pr: PullRequest, request: Exclude<PrRemote, { op: 'pair' | 'unpair' }>): Promise<PrReply<PullRequest>>
}
