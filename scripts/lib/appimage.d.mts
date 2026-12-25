// Typen für tests/unit/scripts/appimage.platform.test.ts (tsc liest .mjs ohne allowJs nicht).
export declare function isAppImage(path: string): boolean
export declare function extractAppImage(appImage: string): { root: string; remove: () => void } | { problem: string }
