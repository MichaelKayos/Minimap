// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Die geschlossene Liste der Gründe einer nativen Session (`nativeReason`), in einem eigenen kleinen Modul, damit das
 * Typenpaket der Erweiterungs-API (`LastRunInfo.reason`) nur diese Liste mitbringt, nicht alle Schemas aus
 * `./native-values.ts`. `native-values.ts` gibt sie weiter; eine Quelle.
 */
import * as v from 'valibot';
export declare const nativeReason: v.PicklistSchema<["not-installed", "signed-out", "offline", "rate-limited", "session-not-found", "permission-required", "invalid-result", "invalid-input", "too-large", "program-incompatible", "flag-locked", "flag-unknown", "value-invalid", "path-unsupported", "timeout", "canceled", "failed", "unclear", "incompatible", "not-entitled", "expired", "revoked", "missing-folder", "folder-busy", "connection-lost", "unsupported", "busy", "wrong-account", "wrong-request", "wrong-run", "wrong-session", "corrupt", "unsupported-version", "storage", "missing", "unavailable", "invalid", "step-limit", "context-full", "server-crashed"], undefined>;
export type NativeReason = v.InferOutput<typeof nativeReason>;
