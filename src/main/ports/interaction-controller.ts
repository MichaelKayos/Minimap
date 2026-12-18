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
import type { Owner } from '../../shared/interactions/interaction'
import type { InteractionRequest } from '../../shared/interactions/mcp'
import type { Refusal } from '../../shared/interactions/reasons'

/** Wer aufruft, aus dem Grant: Umgebung, Principal, Session und der Lauf, der das Token bekam. */
export interface InteractionCaller extends Owner {
  runId: string
}

/** Das Ergebnis eines Werkzeugs als Objekt (structuredContent) oder ein Grund aus dem Vertrag. */
export type InteractionAnswer = { value: object } | Refusal

export interface InteractionController {
  call(caller: InteractionCaller, request: InteractionRequest, signal: AbortSignal): Promise<InteractionAnswer>
}
