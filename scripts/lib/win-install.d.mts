// Typen für tests/unit/scripts/win-install.test.ts (tsc liest .mjs ohne allowJs nicht).
export type UninstallEntry = { key: string; values: Record<string, string> }
export declare function uninstallEntries(output: string): UninstallEntry[]
export declare function minimapUninstall(entries: UninstallEntry[]): UninstallEntry | undefined
export declare function quietUninstall(
  entry: UninstallEntry | undefined
): { program: string; args: string[]; dir: string } | { problem: string }
export declare function installProblems(found: { startMenu: boolean; desktop: boolean }): string[]
export type Leftovers = { dirLeft: boolean; entryLeft: boolean; startMenuLeft: boolean }
export declare function nothingLeft(left: Leftovers): boolean
export declare function uninstallProblems(found: Leftovers & { userDataKept: boolean }): string[]
export declare function nsisGuid(builderYaml: string): { guid: string } | { problem: string }
export declare function uninstallKeyProblems(entry: UninstallEntry | undefined, guid: string): string[]
