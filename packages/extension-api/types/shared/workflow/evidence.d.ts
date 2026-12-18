// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
import * as v from 'valibot';
/** Auch manuelle Angaben aus Markdown sind nur Berichte der umsetzenden Session. */
export declare const reportedEvidence: v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly source: v.LiteralSchema<"implementer", undefined>;
    readonly kind: v.PicklistSchema<["test", "befehl", "screenshot", "commit", "manuell"], undefined>;
    readonly text: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.NonEmptyAction<string, undefined>]>;
    readonly commit: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.RegexAction<string, undefined>]>, undefined>;
}, undefined>, v.CheckAction<{
    source: "implementer";
    kind: "test" | "commit" | "manuell" | "befehl" | "screenshot";
    text: string;
    commit?: string | undefined;
}, undefined>, v.CheckAction<{
    source: "implementer";
    kind: "test" | "commit" | "manuell" | "befehl" | "screenshot";
    text: string;
    commit?: string | undefined;
}, undefined>]>;
export declare function readEvidence(value: string): v.InferOutput<typeof reportedEvidence> | undefined;
