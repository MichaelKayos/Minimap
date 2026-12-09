// Typen für die Listen, die tests/lint aus eslint.config.js liest (tsc liest .js ohne allowJs nicht).
export declare const appShellAdapter: string
export declare const windowKeyFile: string
export declare const nodeGlobalNames: string[]
export declare const componentApiAllowed: Record<string, string[]>
export declare const componentApiTemporary: Record<string, string[]>
export declare const rendererLayers: { type: string; pattern: string }[]
export declare const rendererImports: { paths: { name: string; message: string }[] }
declare const config: unknown
export default config
