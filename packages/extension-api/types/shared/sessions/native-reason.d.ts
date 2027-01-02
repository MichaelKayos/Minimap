// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Die geschlossene Liste der Gründe einer nativen Session (`nativeReason`), in einem eigenen kleinen Modul, damit das
 * Typenpaket der Erweiterungs-API (`LastRunInfo.reason`) nur diese Liste mitbringt, nicht alle Schemas aus
 * `./native-values.ts`. `native-values.ts` gibt sie weiter; eine Quelle.
 */
import * as v from 'valibot';
export declare const nativeReason: v.PicklistSchema<["not-installed", "signed-out", "offline", "rate-limited", "session-not-found", "session-busy", "storage", "permission-required", "invalid-result", "invalid-input", "model-missing", "model-without-tools", "too-large", "program-incompatible", "flag-locked", "flag-unknown", "value-invalid", "path-unsupported", "account-missing", "account-duplicate", "account-unreachable", "account-off", "project-unknown", "timeout", "canceled", "failed", "unclear", "incompatible", "not-entitled", "expired", "revoked", "missing-folder", "folder-busy", "connection-lost", "unsupported", "busy", "wrong-account", "wrong-request", "wrong-run", "wrong-session", "corrupt", "unsupported-version", "missing", "unavailable", "invalid", "server-conflict", "step-limit", "context-full", "output-limit", "server-crashed"], undefined>;
export type NativeReason = v.InferOutput<typeof nativeReason>;
/** Session oder Arbeitsordner sind gerade vergeben; `folder-busy` sagt, dass es am Ordner liegt (remote-control/330). */
export declare const isOccupied: (reason: string | undefined) => boolean;
