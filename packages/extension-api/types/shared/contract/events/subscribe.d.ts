// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Das Abo der Ereignisse des Katalogs (erweiterungen/14): `events.on(name, handler)`
 * in der Oberfläche (`window.minimap.events`) und im Erweiterungs-Host. Eigene
 * Ereignisse der Erweiterungen `ext.<id>.*` (erweiterungen/16) abonniert ein
 * Client genauso nach Namen; sie kommen auf einem Kanal, `events.extension`.
 * Die erste Anmeldung eines Namens meldet ihn dem Kern (`events.subscribe`); der
 * Kern schickt ihn ab dann über `evt` im Strom der Verbindung, bis ihr Bereich
 * endet (Schließen, Neuladen, Absturz). Abmelden wirkt nur hier: Der Kern hört
 * erst mit dem Bereich auf, Ereignisse sind selten (Q34).
 *
 * Ein Ereignis einer Kern-Erweiterung, die gerade nicht läuft (abgeschaltet,
 * fehlgeschlagen, „braucht X“), nennt die Antwort mit Grund (`refused: not-running`,
 * architecture/123), statt still zu schweigen. Das Abo gilt trotzdem: Läuft sie
 * wieder, kommen ihre Ereignisse ohne neue Anmeldung (architecture/124).
 *
 * Mit `where` (architecture/124, `./where.ts`) filtert der Kern vor dem Versand;
 * `on` filtert dieselben Felder noch einmal je Handler, weil sich mehrere Handler
 * (im Erweiterungs-Host mehrere Erweiterungen) eine Verbindung teilen. Ein Filter,
 * der nicht zur Nutzlast passt, ist `invalid-where` und gilt nicht.
 */
import * as v from 'valibot';
import { type EventId } from '../../brands';
import type { Listen } from '../listen';
import { type ExtEvent, type ExtEventName, type ExtPayload } from './extension';
import { type CoreEventName, type CoreEventOf, type PayloadOf } from './index';
import { sinceOutput } from './since';
import { type Where, type WhereData } from './where';
/** Ein Name, den eine Verbindung abonnieren kann: aus dem Katalog des Kerns oder `ext.<id>.*`. */
export type EventName = CoreEventName | ExtEventName;
/**
 * Was an einem Namen nicht stimmt: Die Kern-Erweiterung, der das Ereignis gehört, läuft gerade nicht (das Abo gilt
 * trotzdem), oder der Filter passt nicht zur Nutzlast (das Abo gilt nicht).
 */
declare const SUBSCRIBE_REASONS: readonly ["not-running", "invalid-where"];
export type SubscribeReason = (typeof SUBSCRIBE_REASONS)[number];
/** Abo und Nachlesen der Ereignisse des Katalogs, für jede Art von Verbindung. */
export declare const events: {
    /**
     * Die Anfrage, mit der eine Verbindung Namen des Katalogs abonniert, mit `where` nur, was dazu passt. `refused`
     * nennt Namen mit Grund; die übrigen gelten.
     */
    subscribe: import("../define").RequestEntry<v.ObjectSchema<{
        readonly names: v.SchemaWithPipe<readonly [v.ArraySchema<v.UnionSchema<[v.PicklistSchema<["pull-requests.checks-finished" | "session.status-changed" | "session.run-finished" | "session.ended" | "ticket.created" | "ticket.moved" | "ticket.review-changed" | "ticket.changed" | "feature.completed" | "epic.completed" | "environment.opened" | "environment.closed" | "terminal.ended" | "files.changed" | "extension.enabled" | "extension.disabled" | "extension.reloaded" | "routine.completed" | "workflow.run-started" | "workflow.run-waiting" | "workflow.run-resumed" | "workflow.run-ended" | "workflow.task-started" | "workflow.task-ended" | "workflow.activation-changed" | "app.updated" | "mcp-endpoint.token-renewed" | "access.requested" | "access.granted" | "access.ended" | "work-context.changed" | "work-context.access-revoked" | "setting.changed" | "git.branch-changed" | "git.head-moved" | "git.status-changed" | "git.upstream-changed" | "system-monitor.pressure-changed" | "inbox.message-received" | "inbox.message-answered" | "canvas.saved" | "worktrees.added" | "worktrees.removed" | "interactions.changed" | "interactions.access-changed" | "interactions.library-changed" | "interactions.links-changed" | "interactions.pins-changed" | "pull-requests.label-added" | "pull-requests.label-removed" | "pull-requests.opened" | "pull-requests.commit-pushed" | "pull-requests.ready-for-review" | "pull-requests.converted-to-draft" | "pull-requests.check-failed" | "pull-requests.review-submitted" | "pull-requests.review-requested" | "pull-requests.comment-added" | "pull-requests.conflict-changed" | "pull-requests.branch-pushed" | "pull-requests.merged" | "pull-requests.closed", ...("pull-requests.checks-finished" | "session.status-changed" | "session.run-finished" | "session.ended" | "ticket.created" | "ticket.moved" | "ticket.review-changed" | "ticket.changed" | "feature.completed" | "epic.completed" | "environment.opened" | "environment.closed" | "terminal.ended" | "files.changed" | "extension.enabled" | "extension.disabled" | "extension.reloaded" | "routine.completed" | "workflow.run-started" | "workflow.run-waiting" | "workflow.run-resumed" | "workflow.run-ended" | "workflow.task-started" | "workflow.task-ended" | "workflow.activation-changed" | "app.updated" | "mcp-endpoint.token-renewed" | "access.requested" | "access.granted" | "access.ended" | "work-context.changed" | "work-context.access-revoked" | "setting.changed" | "git.branch-changed" | "git.head-moved" | "git.status-changed" | "git.upstream-changed" | "system-monitor.pressure-changed" | "inbox.message-received" | "inbox.message-answered" | "canvas.saved" | "worktrees.added" | "worktrees.removed" | "interactions.changed" | "interactions.access-changed" | "interactions.library-changed" | "interactions.links-changed" | "interactions.pins-changed" | "pull-requests.label-added" | "pull-requests.label-removed" | "pull-requests.opened" | "pull-requests.commit-pushed" | "pull-requests.ready-for-review" | "pull-requests.converted-to-draft" | "pull-requests.check-failed" | "pull-requests.review-submitted" | "pull-requests.review-requested" | "pull-requests.comment-added" | "pull-requests.conflict-changed" | "pull-requests.branch-pushed" | "pull-requests.merged" | "pull-requests.closed")[]], undefined>, v.GenericSchema<unknown, `ext.${string}.${string}`>], undefined>, undefined>, v.MaxLengthAction<("pull-requests.checks-finished" | "session.status-changed" | "session.run-finished" | "session.ended" | "ticket.created" | "ticket.moved" | "ticket.review-changed" | "ticket.changed" | "feature.completed" | "epic.completed" | "environment.opened" | "environment.closed" | "terminal.ended" | "files.changed" | "extension.enabled" | "extension.disabled" | "extension.reloaded" | "routine.completed" | "workflow.run-started" | "workflow.run-waiting" | "workflow.run-resumed" | "workflow.run-ended" | "workflow.task-started" | "workflow.task-ended" | "workflow.activation-changed" | "app.updated" | "mcp-endpoint.token-renewed" | "access.requested" | "access.granted" | "access.ended" | "work-context.changed" | "work-context.access-revoked" | "setting.changed" | "git.branch-changed" | "git.head-moved" | "git.status-changed" | "git.upstream-changed" | "system-monitor.pressure-changed" | "inbox.message-received" | "inbox.message-answered" | "canvas.saved" | "worktrees.added" | "worktrees.removed" | "interactions.changed" | "interactions.access-changed" | "interactions.library-changed" | "interactions.links-changed" | "interactions.pins-changed" | "pull-requests.label-added" | "pull-requests.label-removed" | "pull-requests.opened" | "pull-requests.commit-pushed" | "pull-requests.ready-for-review" | "pull-requests.converted-to-draft" | "pull-requests.check-failed" | "pull-requests.review-submitted" | "pull-requests.review-requested" | "pull-requests.comment-added" | "pull-requests.conflict-changed" | "pull-requests.branch-pushed" | "pull-requests.merged" | "pull-requests.closed" | `ext.${string}.${string}`)[], 200, undefined>]>;
        readonly where: v.OptionalSchema<v.GenericSchema<unknown, Readonly<Record<string, string | import("./where").WherePrefix>>>, undefined>;
    }, undefined>, {
        refused: {
            name: "pull-requests.checks-finished" | "session.status-changed" | "session.run-finished" | "session.ended" | "ticket.created" | "ticket.moved" | "ticket.review-changed" | "ticket.changed" | "feature.completed" | "epic.completed" | "environment.opened" | "environment.closed" | "terminal.ended" | "files.changed" | "extension.enabled" | "extension.disabled" | "extension.reloaded" | "routine.completed" | "workflow.run-started" | "workflow.run-waiting" | "workflow.run-resumed" | "workflow.run-ended" | "workflow.task-started" | "workflow.task-ended" | "workflow.activation-changed" | "app.updated" | "mcp-endpoint.token-renewed" | "access.requested" | "access.granted" | "access.ended" | "work-context.changed" | "work-context.access-revoked" | "setting.changed" | "git.branch-changed" | "git.head-moved" | "git.status-changed" | "git.upstream-changed" | "system-monitor.pressure-changed" | "inbox.message-received" | "inbox.message-answered" | "canvas.saved" | "worktrees.added" | "worktrees.removed" | "interactions.changed" | "interactions.access-changed" | "interactions.library-changed" | "interactions.links-changed" | "interactions.pins-changed" | "pull-requests.label-added" | "pull-requests.label-removed" | "pull-requests.opened" | "pull-requests.commit-pushed" | "pull-requests.ready-for-review" | "pull-requests.converted-to-draft" | "pull-requests.check-failed" | "pull-requests.review-submitted" | "pull-requests.review-requested" | "pull-requests.comment-added" | "pull-requests.conflict-changed" | "pull-requests.branch-pushed" | "pull-requests.merged" | "pull-requests.closed" | `ext.${string}.${string}`;
            reason: "not-running" | "invalid-where";
        }[];
    }, "window" | "extension-host" | "local">;
    /**
     * Die Quittung (erweiterungen/15): Der Client hat alles bis zum Ereignis `id`
     * verarbeitet. Wer zu viele offen hat, wird mit `slow-consumer` getrennt.
     */
    ack: import("../define").MessageEntry<v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MaxLengthAction<string, 64, undefined>, v.RegexAction<string, undefined>, v.BrandAction<string, "EventId">]>;
    }, undefined>, "window" | "extension-host" | "local">;
    /** Was nach dem Cursor kam, aus dem Journal (erweiterungen/15, `./since`). */
    since: import("../define").RequestEntry<v.ObjectSchema<{
        readonly cursor: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MaxLengthAction<string, 64, undefined>, v.RegexAction<string, undefined>, v.BrandAction<string, "EventId">]>;
    }, undefined>, {
        events: import("./define").CoreEvent<string, unknown>[];
        more: boolean;
    } | {
        reason: "expired";
    }, "window" | "extension-host" | "local">;
    /** Jedes eigene Ereignis einer Erweiterung (erweiterungen/16), für Verbindungen, die seinen Namen abonnierten. */
    extension: import("../define").EventEntry<ExtEvent>;
};
/** Die Antwort von `events.since`: Ereignisse nach dem Cursor, oder `expired`. */
type EventsSince = v.InferOutput<typeof sinceOutput>;
/** Die Antwort von `events.subscribe`: was nicht abonniert ist, mit Grund. */
type Subscribed = v.InferOutput<typeof events.subscribe.output>;
/** Wie ein Abo filtert: `where` aus Feldern der Nutzlast `P` (architecture/124). */
export interface OnOptions<P> {
    readonly where?: Where<P>;
}
/** Was ein Client von den Ereignissen des Katalogs sieht. */
export interface EventsApi {
    /** Meldet `handler` für das Ereignis `name` an, mit `where` nur für Passendes; gibt das Abmelden zurück. */
    on<N extends CoreEventName>(name: N, handler: (event: CoreEventOf<N>) => void, options?: OnOptions<PayloadOf<N>>): () => void;
    /** Ein eigenes Ereignis einer Erweiterung, `ext.<id>.<was-geschah>` (erweiterungen/16). */
    on(name: ExtEventName, handler: (event: ExtEvent) => void, options?: OnOptions<ExtPayload>): () => void;
    /** Wie `on`, aber nur für das erste passende Ereignis; danach ist der Handler abgemeldet. */
    once<N extends CoreEventName>(name: N, handler: (event: CoreEventOf<N>) => void, options?: OnOptions<PayloadOf<N>>): () => void;
    once(name: ExtEventName, handler: (event: ExtEvent) => void, options?: OnOptions<ExtPayload>): () => void;
    /**
     * Was nach dem Ereignis `cursor` kam, in der Reihenfolge, höchstens
     * `JOURNAL_PAGE` (`more`: ab dem letzten weiterlesen). `expired`: den Stand neu lesen.
     */
    since(cursor: EventId): Promise<EventsSince>;
}
/** Die Einträge des Bereichs `events`, wie `createApi` sie baut. */
interface EventsArea {
    subscribe(input: {
        names: EventName[];
        where?: WhereData;
    }): Promise<Subscribed>;
    ack(input: {
        id: EventId;
    }): void;
    since(input: {
        cursor: EventId;
    }): Promise<EventsSince>;
}
/**
 * `events.on` über die Verteilung von `createApi` (`listen`) und die Nachricht
 * `subscribe`; `since` als Anfrage. Jedes Ereignis, das ankommt, wird quittiert
 * (`ack`), einmal je Runde mit der letzten `id`, nachdem alle Handler es hatten:
 * Ein Client, dessen Handler den Takt nicht halten, quittiert so spät und wird
 * vom Kern getrennt, statt Ereignisse zu verlieren.
 */
export declare function eventsApi(listen: Listen, area: EventsArea): EventsApi;
/** `once` aus einem `on`: Der Handler läuft beim ersten Ereignis, das `on` ihm gibt, danach ist er abgemeldet. */
export declare function onceVia(on: EventsApi['on']): EventsApi['once'];
export {};
