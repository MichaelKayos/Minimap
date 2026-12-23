/**
 * Port „Interaktionsspeicher“ (agent-driven-interactions/06, architektur.md
 * Schritt 4 und Speicher und Konflikte): Stand, Antwortereignis und
 * Zustellauftrag einer Interaktion je Umgebung im lokalen App-Speicher.
 * Umgesetzt in `adapters/app-data/interaction-store.ts` über `AppData`.
 *
 * - `commit` schreibt Ereignis, neuen Stand und ausstehenden Zustellauftrag in
 *   einem Zug; erst danach darf die App „Gespeichert“ zeigen.
 * - Ein Auftrag ist `stored`, bis eine Empfangsbestätigung (`acknowledge`) ihn
 *   auf `delivered` setzt. Eine Wiederholung trägt dieselbe `eventId`;
 *   `markAttempt` zählt sie nur.
 * - In die Outbox kommen nur bestätigte Antworten und der Ablauf aus `commit`. Die Ansicht
 *   eines Checkpoints (Entwürfe, Auswahl) bleibt lokal und wird nie zugestellt.
 * - Unlesbare Teile werden isoliert und als Verlust benannt; gelesen wird der
 *   letzte gültige Stand, ohne einen Agenten oder eine Session zu starten.
 * - Eine erledigte Interaktion (`settledLongAgo`) fällt nach `RETENTION_MS`
 *   weg: Lesen lässt sie aus, das nächste Schreiben der Umgebung entfernt sie.
 *   Ein Auftrag, der noch aussteht, hält sie immer fest. Mit ihr enden ihre
 *   gemerkten requestKeys.
 *
 * - Je Interaktion bleibt die Versionshistorie (Ticket 17, Q34, Q91): ein Schnappschuss je Inhaltsfassung,
 *   angelegt, sobald `save` oder `commit` eine neue Fassung sieht, begrenzt in `versions.ts`. Eine Datei
 *   des Formats 1 (vor Ticket 17) wird gelesen; ihre Historie entsteht aus den gemerkten Ständen.
 *
 * Kein Aufruf wirft: Ergebnisse tragen den Wert oder einen geschlossenen Grund.
 */
import type { Refused } from '../../shared/file-problem'
import type { CheckpointView } from '../../shared/interactions/checkpoint'
import type { InteractionEvent } from '../../shared/interactions/events'
import type { InteractionEventId, InteractionId } from '../../shared/interactions/ids'
import { isFinal, type Interaction } from '../../shared/interactions/interaction'
import type { StoredVersion } from '../../shared/interactions/versions'

/**
 * - `unavailable`: Die Datei ließ sich nicht lesen oder schreiben; nichts hat sich geändert.
 * - `corrupt`: Die ganze Datei ist kein lesbarer Speicher; es gibt keinen gültigen Stand.
 * - `unsupported-version`: Eine neuere Fassung der App schrieb die Datei; sie bleibt unberührt.
 * - `conflict`: veraltete Basis, ein überschriebenes Ereignis oder dieselbe `eventId` mit anderem Inhalt.
 * - `missing`: Interaktion oder Auftrag gibt es nicht.
 * - `invalid`: Der übergebene Stand passt nicht zum Speicherschema; nichts wird geschrieben.
 */
export type InteractionStoreReason =
  | 'unavailable'
  | 'corrupt'
  | 'unsupported-version'
  | 'conflict'
  | 'missing'
  | 'invalid'

type ReadReason = 'unavailable' | 'corrupt' | 'unsupported-version'

/** Ein Zustellauftrag (Outbox: eventId, Empfänger); der Inhalt steht im Ereignis der Interaktion. */
export interface DeliveryJob {
  interactionId: InteractionId
  eventId: InteractionEventId
  sequence: number
  recipient: string
  state: 'stored' | 'delivered'
  /** Wie oft der Adapter das Ereignis angeboten hat. */
  attempts: number
  storedAt: number
  lastAttemptAt?: number
  deliveredAt?: number
}

/** So lange bleibt eine erledigte Interaktion nach ihrer letzten Änderung im Speicher: 30 Tage. */
export const RETENTION_MS = 30 * 24 * 60 * 60_000

/**
 * Darf der Speicher den Eintrag fallen lassen? Endgültig (abgelehnt,
 * abgelaufen, geschlossen) oder beantwortet, jeder Auftrag zugestellt und die
 * letzte Änderung (Stand, Versuch, Zustellung) länger als `RETENTION_MS` her.
 * Ein geschlossener Eintrag hat keinen Auftrag und fällt nach der Frist weg.
 */
export function settledLongAgo(latest: Restored, jobs: readonly DeliveryJob[], now: number): boolean {
  const { state } = latest.interaction
  if (!isFinal(state) && state !== 'answered') return false
  if (jobs.some((job) => job.state !== 'delivered')) return false
  const touched = Math.max(latest.savedAt, ...jobs.map((job) => Math.max(job.deliveredAt ?? 0, job.lastAttemptAt ?? 0)))
  return now - touched > RETENTION_MS
}

/** Ein ausstehender Auftrag mit dem Ereignis, das zugestellt werden soll. */
export interface PendingDelivery {
  job: DeliveryJob
  event: InteractionEvent
}

/** Der letzte gültige Stand einer Interaktion. */
export interface Restored {
  interaction: Interaction
  view: CheckpointView
  savedAt: number
}

/**
 * Ein benannter Verlust: `file` (die ganze Datei war unlesbar und liegt als
 * Sicherung daneben), `interaction` (ein Eintrag ohne gültigen Stand),
 * `revision` (ein Stand, ältere gelten weiter) oder `job` (ein Zustellauftrag).
 * Die Daten selbst bleiben in der Quarantäne der Datei.
 */
export interface Loss {
  kind: 'file' | 'interaction' | 'revision' | 'job'
  /** Die Interaktion, soweit bekannt; leer bei `file`. */
  key: string
  at: number
}

interface EnvironmentRecords {
  interactions: Restored[]
  pending: PendingDelivery[]
  losses: Loss[]
}

/** Ein neuer Stand ohne Ereignis: Anlage, neue Fassung, Schließen oder nur die Ansicht. */
export interface CheckpointWrite {
  interaction: Interaction
  view: CheckpointView
  /** Die Revision, auf der der Stand beruht; 0 bei einer neuen Interaktion. */
  base: number
}

/** Eine bestätigte Antwort: `event` ist das letzte Ereignis von `interaction`. */
export interface AnswerWrite extends CheckpointWrite {
  event: InteractionEvent
  recipient: string
}

export interface InteractionStore {
  /** Alle Interaktionen der Umgebung mit ihrem letzten gültigen Stand, die ausstehenden Aufträge und die Verluste. */
  load(environment: string): EnvironmentRecords | Refused<ReadReason>
  /** Der letzte gültige Stand einer Interaktion und ihre Verluste. */
  latest(environment: string, id: InteractionId): (Restored & { losses: Loss[] }) | Refused<ReadReason | 'missing'>
  /** Die gemerkten Fassungen einer Interaktion, die älteste zuerst, die gezeigte zuletzt (Ticket 17). */
  versions(environment: string, id: InteractionId): StoredVersion[] | Refused<ReadReason | 'missing'>
  /** Die Aufträge im Zustand `stored`, in der Folge ihrer Speicherung. */
  pending(environment: string): PendingDelivery[] | Refused<ReadReason>
  /** Speichert einen Stand ohne Zustellauftrag. Ereignisse dürfen nur angehängt werden. */
  save(environment: string, write: CheckpointWrite): { savedAt: number } | Refused<InteractionStoreReason>
  /**
   * Speichert Antwortereignis, Stand und Zustellauftrag in einem Zug. Dieselbe
   * `eventId` mit gleichem Inhalt ist eine Wiederholung (`repeated`, kein
   * zweiter Auftrag), mit anderem Inhalt `conflict`.
   */
  commit(
    environment: string,
    write: AnswerWrite
  ): { job: DeliveryJob; repeated: boolean } | Refused<InteractionStoreReason>
  /** Zählt einen Zustellversuch; ein zugestellter Auftrag bleibt unverändert. */
  markAttempt(
    environment: string,
    id: InteractionId,
    eventId: InteractionEventId
  ): DeliveryJob | Refused<InteractionStoreReason>
  /**
   * Die Empfangsbestätigung bis zur Sequenz `through` (lückenlos, wie `ackThrough`):
   * setzt `acknowledged` der Interaktion und die Aufträge bis dahin auf `delivered`, in einem Zug.
   * Nur hier ändert sich `acknowledged`: `save` und `commit` mit einem anderen Wert sind `conflict`.
   * Zurück kommen die neu zugestellten Aufträge und die Interaktion mit der Bestätigung.
   */
  acknowledge(
    environment: string,
    id: InteractionId,
    through: number
  ): { delivered: DeliveryJob[]; interaction: Interaction } | Refused<InteractionStoreReason>
}
