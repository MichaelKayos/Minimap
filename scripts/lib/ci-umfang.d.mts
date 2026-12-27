// Typen für tests/unit/scripts/ci-umfang.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function ciScope(files: string[]): { code: boolean; dependencies: boolean }
export declare function scopeOutput(text: string): string
export declare function probeScope(files: string[]): boolean
export declare function platformScope(files: string[]): boolean
export declare function probeOutput(text: string): string
