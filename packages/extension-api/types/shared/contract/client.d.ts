// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Die Naht zwischen Oberfläche und Hauptprozess auf der Seite der Oberfläche:
 * `createApi` baut aus einem schmalen `Transport` das typisierte Objekt für
 * `window.minimap`. Der Transport kennt nur Kanäle und Werte, kein Electron.
 *
 * `createApi` meldet beim Aufbau jeden Ereigniskanal genau einmal beim Transport
 * an und verteilt selbst, synchron. Anfragen und Nachrichten warten, bis alle
 * Anmeldungen gelten (`ready`). „Erst abonnieren, dann anfragen“ hängt darum
 * nicht daran, dass der Transport synchron anmeldet.
 */
import type { HostInfo } from '../host';
import type { Language } from '../i18n';
import { type ApiOf, type Entry } from './define';
import { type MinimapApi } from './index';
/**
 * Was die Oberfläche vom Weg zum Hauptprozess braucht. Jeder Transport hält
 * diese Zusagen; die Konformitätssuite (`tests/unit/shared/contract/transport-conformance.ts`)
 * prüft sie für jeden.
 * Heute: Electron (`preload/electron-transport.ts`) und Rahmen über einen Strom
 * (`./frame-transport.ts`, architecture/114).
 *
 * - **Anmelden:** Eine Anmeldung mit `on` gilt, sobald `on` zurückkehrt, oder,
 *   gibt es ein `Promise` zurück, sobald dieses erfüllt ist. Ab dann kommt jedes
 *   Ereignis an, das der Hauptprozess sendet. `on` lehnt nicht ab.
 * - **Reihenfolge:** Anfragen und Nachrichten erreichen den Hauptprozess in der
 *   Reihenfolge der Aufrufe, `send` untereinander und gegenüber `invoke`. Ein
 *   Ereignis, das der Hauptprozess vor der Antwort auf eine Anfrage sendet, kommt
 *   vor der Antwort an. Ein Transport, der das nicht von sich aus kann, reiht ein.
 * - **Fehlerform:** Eine abgelehnte Anfrage lehnt mit einem `Error` ab, dessen
 *   `message` der markierte Fehler aus `ipcError` (`../failure`) ist, ohne
 *   Vorsatz des Transports; `remoteFailure` liest ihn. Scheitert der Transport
 *   selbst, etwa ohne Handler für den Kanal, ist es ein solcher Fehler der Art
 *   `unexpected`.
 */
export interface Transport {
    /** Eine Anfrage mit genau einer Eingabe; ohne Eingabe `undefined`. */
    invoke(channel: string, input: unknown): Promise<unknown>;
    /** Eine Nachricht mit genau einer Eingabe, ohne auf etwas zu warten. */
    send(channel: string, input: unknown): void;
    /**
     * Ein Empfänger für einen Ereigniskanal. `createApi` meldet je Kanal genau
     * einen an, vor der ersten Anfrage; der Empfänger wirft nicht.
     */
    on(channel: string, listener: (value: unknown) => void): void | Promise<void>;
    /** Was beim Laden des Fensters schon feststeht. */
    readonly boot: {
        readonly host: HostInfo;
        readonly language: Language;
    };
}
/** Meldet einen Abonnenten für einen Ereigniskanal an und gibt das Abmelden zurück. */
export type Listen = (channel: string, listener: (value: unknown) => void) => () => void;
/** Der Weg, den die API nimmt: Anfragen und Nachrichten erst, wenn alle Anmeldungen gelten. */
interface Connection extends Pick<Transport, 'invoke' | 'send'> {
    readonly listen: Listen;
    /** Erfüllt, sobald jeder Ereigniskanal angemeldet ist. Lehnt nicht ab. */
    ready(): Promise<void>;
    /**
     * Wohin der Fehler eines Abonnenten geht, und der einer gescheiterten
     * Anmeldung. Bis die Oberfläche etwas setzt, in die Konsole.
     */
    onListenerError(handler: (error: unknown) => void): void;
}
/**
 * Meldet jeden der Kanäle gleich beim Transport an und verteilt ihre Ereignisse
 * an die Abonnenten. Bis alle Anmeldungen gelten, stehen Anfragen und
 * Nachrichten in einer Schlange, in der Reihenfolge der Aufrufe.
 */
export declare function connect(transport: Transport, channels: Iterable<string>): Connection;
/** Ein Bereich des Vertrags als Objekt für `window.minimap`. */
export declare function apiOf<C extends Record<string, Entry>>(contract: C, calls: Pick<Transport, 'invoke' | 'send'>, listen: Listen): ApiOf<C>;
/** Alles von `window.minimap` außer dem, was nur das Preload-Skript kann. */
type ClientApi = Omit<MinimapApi, 'pathOfFile'>;
export declare function createApi(transport: Transport): ClientApi;
export {};
