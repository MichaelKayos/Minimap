// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
import * as v from 'valibot';
export declare const checkPlan: v.StrictObjectSchema<{
    readonly kind: v.PicklistSchema<["standard", "review", "critical"], undefined>;
    readonly expectation: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.TrimAction, v.NonEmptyAction<string, undefined>, v.MaxLengthAction<string, 500, undefined>, v.RegexAction<string, undefined>]>;
    readonly reference: v.VariantSchema<"kind", [v.StrictObjectSchema<{
        readonly kind: v.LiteralSchema<"manual", undefined>;
    }, undefined>, v.StrictObjectSchema<{
        readonly kind: v.LiteralSchema<"studio", undefined>;
    }, undefined>, v.StrictObjectSchema<{
        readonly kind: v.LiteralSchema<"workflow", undefined>;
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>]>;
        readonly version: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>]>;
    }, undefined>], undefined>;
}, undefined>;
export type CheckPlan = v.InferOutput<typeof checkPlan>;
export declare function readCheckPlan(value: string): CheckPlan | undefined;
export declare function planLine({ kind, expectation, reference }: CheckPlan): string;
