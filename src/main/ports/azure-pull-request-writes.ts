/**
 * Port „Schreiben an Pull Requests in Azure DevOps“ (azure-devops/10 und 11, ADR 0058): eine feste Liste benannter Vorgänge,
 * getrennt vom lesenden Port `AzureDevOps`. Es gibt keinen freien Aufruf und nichts, was ein Work Item ändert.
 *
 * Jeder Grund außer `maybe-written` heißt: Es ist sicher nichts geschrieben. `maybe-written` gilt, sobald der Aufruf
 * begonnen hat und keine verwertbare Antwort kam; der Aufrufer liest dann nach, bevor er noch einmal schreibt.
 */
import type { AzureConnection } from '../../shared/azure-devops/connection'
import type { AzureReason } from '../../shared/azure-devops/reasons'
import type { AzurePullRequest } from './azure-devops'

export type AzureWritten<T, R extends string = never> = { value: T } | { reason: AzureReason | 'maybe-written' | R }

/**
 * Warum der Dienst Anlegen oder Abschließen ablehnt. `exists`: Zu diesen Branches gibt es schon einen offenen PR.
 * `stale`: Der PR steht bei einem anderen Commit. `blocked`: Er ist ein Entwurf, oder eine Policy ist nicht erfüllt.
 */
export type AzureRejection = 'exists' | 'stale' | 'blocked'

/** So viele UTF-16-Einheiten nimmt der Dienst als Beschreibung an. */
export const DESCRIPTION_LIMIT = 4000
/** So viele beim Titel; einen längeren kürzt der Dienst ohne Fehler. */
export const TITLE_LIMIT = 400

/** Was beim Anlegen feststeht; Branches ohne `refs/heads/`. */
interface AzureNewPullRequest {
  source: string
  target: string
  title: string
  description: string
}

/** Ein Pull Request in einem Repository des Projekts. */
export interface AzurePullRequestRef {
  connection: AzureConnection
  repository: string
  number: number
}

/** Ein Kommentar, wie der Dienst ihn nach dem Schreiben nennt; `author` ist die Kennung des Kontos. */
export interface AzureWrittenComment {
  author: string
  text: string
}

export interface AzurePullRequestWrites {
  /** Ein neuer Thread mit diesem Text. */
  comment(at: AzurePullRequestRef, text: string, signal: AbortSignal): Promise<AzureWritten<AzureWrittenComment>>
  /** Eine Antwort im Thread; `parent` ist dessen erster Kommentar. */
  reply(
    at: AzurePullRequestRef,
    to: { thread: number; parent: number },
    text: string,
    signal: AbortSignal
  ): Promise<AzureWritten<AzureWrittenComment>>
  /** Ersetzt die Beschreibung; die Antwort ist die neue. */
  describe(at: AzurePullRequestRef, description: string, signal: AbortSignal): Promise<AzureWritten<string>>
  /** Ein Entwurf im Repository, aus einem seiner Branches. */
  create(
    at: Omit<AzurePullRequestRef, 'number'>,
    input: AzureNewPullRequest,
    signal: AbortSignal
  ): Promise<AzureWritten<AzurePullRequest, AzureRejection>>
  /**
   * Schließt den PR beim Commit `head` ab; umgeht keine Policy, löscht keinen Branch und ändert kein Work Item. Die
   * Antwort ist der PR direkt danach, meist noch `active`: Gemergt ist er erst, wenn er beim Nachlesen `completed` ist.
   */
  complete(
    at: AzurePullRequestRef,
    how: { head: string; strategy: 'squash' | 'merge' },
    signal: AbortSignal
  ): Promise<AzureWritten<AzurePullRequest, AzureRejection>>
}
