// Typen für tests/unit/scripts/doc-comments.test.ts und tests/lint/doc-kommentare.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function fileHeader(text: string): string | undefined
export declare function vueScript(text: string): { code: string; line: number } | undefined
export declare function commentText(comment: string): string
export declare function firstSentence(text: string): string
export declare function splitDocumentReferences(text: string): { text: string; adr?: string; document?: string }[]
