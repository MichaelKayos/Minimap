/**
 * Port „Übergabe über die Agent Inbox“ (agent-driven-interactions/21, Q29, Q92): Die Interaktionsseiten fragen die
 * Inbox, an wen eine Seite gehen kann, und lassen ihr die Übergabe als Nachricht `handoff` zustellen. Die Inbox ist
 * eine eigene Erweiterung: Sie bietet den Port über den Behälter der Beiträge, abgeschaltet fehlt er und eine
 * Übergabe ist `unavailable`. Kein Schreibzugriff auf ihren Speicher von außen (architektur.md, „Wiederverwendung“).
 */
import type { AbsolutePath } from '../../shared/brands'
import type { HandoverRecipient } from '../../shared/interactions/handover-preview'

/** Die Nachricht an den Empfänger; Text und Schlüssel bauen die Interaktionsseiten. */
export interface HandoverNotice {
  /** Ein Agent der Inbox, etwa `agent:pruefer`. */
  agent: string
  title: string
  body: string
  /** Gleiche Übergabe, gleicher Schlüssel: Eine Wiederholung legt kein zweites Gespräch an. */
  idempotencyKey: string
}

export interface HandoverInbox {
  /** Die Agenten der Umgebung, an die eine Seite gehen kann: mit Principal und Session, in der sie arbeiten. */
  recipients(environment: AbsolutePath): Promise<readonly HandoverRecipient[]>
  /** Stellt die Übergabe als neues Gespräch zu; `false`: nicht geschrieben. */
  deliver(environment: AbsolutePath, notice: HandoverNotice): Promise<boolean>
}
