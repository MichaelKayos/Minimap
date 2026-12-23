// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Eigene Ereignisse der Erweiterungen senden (erweiterungen/16, Q32, ADR 0027): Ein Renderer-Teil im Fenster und ein
 * Haupt-Teil im Erweiterungs-Host senden ein Ereignis `ext.<id>.<was-geschah>` an den Kern. Der Kern prüft, dass es
 * ihrer eigenen Kennung gehört, dass die Erweiterung für den Absender läuft und dass Name und Nutzlast zu ihrem
 * Manifest passen; dann vergibt der Sink `id` und `at`, schreibt es ins Journal und gibt es an die Abos. Ereignisse
 * des Kerns kann keine Erweiterung senden.
 *
 * Welche Erweiterung sendet, nennt sie selbst (`extension`), wie in der API v1: kein Sicherheitsrand, ein Gurt für
 * ehrliche Erweiterungen.
 */
import * as v from 'valibot';
/**
 * Warum ein Ereignis nicht hinausging: Es gehört nicht unter `ext.<eigene id>.*` (auch jedes des Kerns), die
 * Erweiterung läuft für den Absender nicht, ihr Manifest erklärt es nicht, oder die Nutzlast passt nicht.
 */
declare const PUBLISH_REASONS: readonly ["not-own", "not-running", "unknown-event", "invalid-payload"];
export type PublishReason = (typeof PUBLISH_REASONS)[number];
export declare const extensionEvents: {
    publish: import("./define").RequestEntry<v.ObjectSchema<{
        readonly extension: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MaxLengthAction<string, 64, undefined>, v.RegexAction<string, undefined>]>;
        readonly name: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MaxLengthAction<string, 200, undefined>]>;
        readonly payload: v.UnknownSchema;
    }, undefined>, {
        id: string & v.Brand<"EventId">;
    } | {
        reason: "not-running" | "invalid-payload" | "not-own" | "unknown-event";
    }, "window" | "extension-host">;
};
export {};
