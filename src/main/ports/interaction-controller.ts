/**
 * Port „Interaktions-Controller“ (agent-driven-interactions/02, architektur.md):
 * Das Gateway des MCP-Servers `minimap-interactions` reicht jeden geprüften
 * Werkzeugaufruf mit dem Aufrufer aus dem eingelösten Grant hierher. Der
 * Controller entscheidet über Besitz, Zustand und Warten; eine fremde oder
 * unbekannte Interaktions-ID ist `unauthorized`, ohne zu verraten, ob es sie gibt.
 *
 * `signal` endet, wenn der Agent den Aufruf abbricht, die Verbindung abreißt
 * oder der Lauf endet. Ein abgebrochenes Warten ändert nichts: kein Ereignis,
 * keine neue Revision.
 */
import type { Interaction, Owner } from '../../shared/interactions/interaction'
import type { InteractionRequest } from '../../shared/interactions/mcp'
import type { Refusal } from '../../shared/interactions/reasons'

/** Wer aufruft, aus dem Grant: Umgebung, Principal, Session und der Lauf, der das Token bekam. */
export interface InteractionCaller extends Owner {
  runId: string
}

/**
 * Ein `wait_for_response` (auch `create_interaction` mit `waitMs`) einer Session, wie der Hauptprozess es sieht
 * (agent-driven-interactions/22, Q94): `waiting`, sobald das Warten beginnt; `answered`, sobald es dem Agenten ein
 * Ereignis liefert. Die Angaben kommen aus dem Grant und dem Buch, nie aus Parametern des Agenten.
 */
export interface InteractionWait {
  kind: 'waiting' | 'answered'
  caller: Owner
  interaction: Interaction
}

/** Das Ergebnis eines Werkzeugs als Objekt (structuredContent) oder ein Grund aus dem Vertrag. */
export type InteractionAnswer = { value: object } | Refusal

export interface InteractionController {
  call(caller: InteractionCaller, request: InteractionRequest, signal: AbortSignal): Promise<InteractionAnswer>
}
