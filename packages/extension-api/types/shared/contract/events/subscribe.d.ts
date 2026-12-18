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
 */
import * as v from 'valibot';
import { type EventId } from '../../brands';
import type { Listen } from '../client';
import { type ExtEvent, type ExtEventName } from './extension';
import { type CoreEventName, type CoreEventOf } from './index';
import { sinceOutput } from './since';
/** Ein Name, den eine Verbindung abonnieren kann: aus dem Katalog des Kerns oder `ext.<id>.*`. */
export type EventName = CoreEventName | ExtEventName;
/** Abo und Nachlesen der Ereignisse des Katalogs, für jede Art von Verbindung. */
export declare const events: {
    /** Die Nachricht, mit der eine Verbindung Namen des Katalogs abonniert. */
    subscribe: import("../define").MessageEntry<v.ObjectSchema<{
        readonly names: v.SchemaWithPipe<readonly [v.ArraySchema<v.UnionSchema<[v.PicklistSchema<["environment.opened" | "environment.closed" | "extension.enabled" | "extension.disabled" | "files.changed" | "session.status-changed" | "session.ended" | "terminal.ended" | "ticket.created" | "ticket.moved" | "ticket.changed", ...("environment.opened" | "environment.closed" | "extension.enabled" | "extension.disabled" | "files.changed" | "session.status-changed" | "session.ended" | "terminal.ended" | "ticket.created" | "ticket.moved" | "ticket.changed")[]], undefined>, v.GenericSchema<unknown, `ext.${string}.${string}`>], undefined>, undefined>, v.MaxLengthAction<("environment.opened" | "environment.closed" | "extension.enabled" | "extension.disabled" | "files.changed" | "session.status-changed" | "session.ended" | "terminal.ended" | "ticket.created" | "ticket.moved" | "ticket.changed" | `ext.${string}.${string}`)[], 200, undefined>]>;
    }, undefined>, "local" | "window" | "extension-host">;
    /**
     * Die Quittung (erweiterungen/15): Der Client hat alles bis zum Ereignis `id`
     * verarbeitet. Wer zu viele offen hat, wird mit `slow-consumer` getrennt.
     */
    ack: import("../define").MessageEntry<v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MaxLengthAction<string, 64, undefined>, v.RegexAction<string, undefined>, v.BrandAction<string, "EventId">]>;
    }, undefined>, "local" | "window" | "extension-host">;
    /** Was nach dem Cursor kam, aus dem Journal (erweiterungen/15, `./since`). */
    since: import("../define").RequestEntry<v.ObjectSchema<{
        readonly cursor: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MaxLengthAction<string, 64, undefined>, v.RegexAction<string, undefined>, v.BrandAction<string, "EventId">]>;
    }, undefined>, {
        events: import("./define").CoreEvent<string, unknown>[];
        more: boolean;
    } | {
        reason: "expired";
    }, "local" | "window" | "extension-host">;
    /** Jedes eigene Ereignis einer Erweiterung (erweiterungen/16), für Verbindungen, die seinen Namen abonnierten. */
    extension: import("../define").EventEntry<ExtEvent>;
};
/** Die Antwort von `events.since`: Ereignisse nach dem Cursor, oder `expired`. */
type EventsSince = v.InferOutput<typeof sinceOutput>;
/** Was ein Client von den Ereignissen des Katalogs sieht. */
export interface EventsApi {
    /** Meldet `handler` für das Ereignis `name` an; gibt das Abmelden zurück. */
    on<N extends CoreEventName>(name: N, handler: (event: CoreEventOf<N>) => void): () => void;
    /** Ein eigenes Ereignis einer Erweiterung, `ext.<id>.<was-geschah>` (erweiterungen/16). */
    on(name: ExtEventName, handler: (event: ExtEvent) => void): () => void;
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
    }): void;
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
export {};
