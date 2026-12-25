/**
 * Der Anspruch eines Rechners auf einen Pull Request (workflows/85, ADR 0052): was GitHub dafür kann (`ClaimRemote`) und was
 * die Auslöser der Workflows davon brauchen (`PullRequestClaims`).
 */
import type { AbsolutePath } from '../../shared/brands'
import type { ClaimReason, PullClaim } from '../../shared/pull-request-claim'
import type { StackRank } from '../../shared/workflows/autopilots/stack'

/** Alles, was in einer Markierung steht, neben der Fassung des Formats. */
export interface ClaimContent {
  machineId: string
  machine: string
  /** Wann der Rechner den Anspruch setzte, in Millisekunden seit 1970. */
  at: number
}

/** Eine Markierung auf GitHub; ohne `content` ist sie nicht lesbar und gehört einem unbekannten Rechner. */
export interface RemoteClaim {
  number: number
  tag: PullClaim['tag']
  content?: ClaimContent | undefined
}

export type ClaimReply<T> = { value: T } | { reason: ClaimReason }

/** Die Markierungen eines Repositorys. Mehr als sie schreibt dieser Zugang nicht. */
export interface ClaimRemote {
  repository: string
  list(): Promise<ClaimReply<RemoteClaim[]>>
  /** `undefined`: Niemand beansprucht ihn. */
  read(number: number): Promise<ClaimReply<RemoteClaim | undefined>>
  /**
   * Setzt eine neue Markierung, nie über eine vorhandene (`exists`). Bei `offline` und `unavailable` kann sie trotzdem
   * stehen: Das sagt erst `read`.
   */
  create(number: number, content: ClaimContent): Promise<{ value: RemoteClaim } | { reason: ClaimReason | 'exists' }>
  remove(number: number): Promise<ClaimReply<true>>
  /** Wann der Pull Request geschlossen wurde; `null`, solange er offen ist. */
  closedAt(number: number): Promise<ClaimReply<number | null>>
}

/** Der Stand der Ansprüche im Speicher. */
export interface ClaimsReading {
  /** Jeder bekannte Anspruch, der eigene (`own`) mit dem Beginn (`since`). */
  claims: readonly PullClaim[]
  /** Warum es gerade für keinen Pull Request geht. */
  problem?: ClaimReason | undefined
  /** Warum es für einzelne nicht ging. */
  problems: ReadonlyMap<number, ClaimReason>
}

/**
 * Ob dieser Rechner einen Pull Request noch nehmen darf (workflows/86): `full`, er beansprucht schon so viele wie erlaubt, oder
 * ein wichtigerer wartet auf den Platz; `unread`, diese Umgebung hat ihre Ansprüche noch nie gelesen, oder eine andere, und die
 * Frist dafür läuft noch.
 */
type ClaimPlace = 'free' | 'full' | 'unread'

/**
 * Der Anspruch vor dem Start eines Autopiloten. Die Erweiterung Pull Requests bietet ihn an; ohne sie startet an einem Pull
 * Request nichts. Den Takt hat allein sie: Was `latest` gegen einen Start nennt, gilt bis zu ihrem nächsten Lesen.
 */
export interface PullRequestClaims {
  /** Derselbe Pull Request heißt in jeder Umgebung gleich, die dasselbe Repository zeigt. */
  keyOf(environment: AbsolutePath, number: number): string
  latest(environment: AbsolutePath): ClaimsReading | undefined
  /** Wer fragt, wartet damit auch: Bis er einen Platz hat, kommt kein Nachrangiger vor ihm dran, gleich in welcher Umgebung. */
  place(environment: AbsolutePath, number: number, rank: StackRank): ClaimPlace
  /**
   * Liest den Anspruch frisch und setzt ihn, wenn es keinen gibt und ein Platz frei ist. Wahr nur, wenn dieser Rechner ihn
   * hält.
   */
  take(environment: AbsolutePath, number: number, rank: StackRank): Promise<boolean>
}
