// Typen für tests/unit/scripts/plugin-removal.test.ts und tests/lint/plugin-removal-list.test.ts.
export type RemovalExcept = { pattern: string; why: string; followUp?: string }
export type RemovalEntry = { files: string[]; except: RemovalExcept[] }
export type RemovalList = Record<string, RemovalEntry>
export declare function readRemovalList(
  text: string
): { list: RemovalList } | { reason: 'invalid-list'; issues?: unknown }
export declare function matchFiles(root: string, patterns: readonly string[]): string[]
export declare function ownFiles(root: string, entry: RemovalEntry): string[]
export declare function toleratedFiles(root: string, entry: RemovalEntry): { file: string; followUp: string }[]
export declare function withoutPlugin(text: string, id: string): { text: string } | { reason: 'list-entry-missing' }
export declare function usesOf(text: string): { uses: string[] } | { reason: 'uses-unreadable' }
export declare function withUsers(
  id: string,
  usesById: Record<string, readonly string[]>,
  order: readonly string[]
): string[]
export declare function foreignErrors(output: string): { file: string; lines: string[] }[]
