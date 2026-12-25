// Typen für tests/unit/scripts/code-doku-suche.test.ts und tests/lint/doc-kommentare.test.ts (tsc liest .mjs ohne allowJs nicht).
export interface DocSymbol {
  name: string
  file: string
  line: number
  signature: string
  doc: string
}
export interface DocFiles {
  all(): string[]
  containing(text: string): string[]
  read(file: string): string
  kind(path: string): 'folder' | 'file' | undefined
}
export type DocResult =
  | { kind: 'folder'; term: string; modules: { file: string; purpose: string }[] }
  | { kind: 'file'; term: string; doc: string; symbols: DocSymbol[] }
  | { kind: 'symbol'; term: string; symbols: DocSymbol[] }
  | { kind: 'similar'; term: string; symbols: DocSymbol[]; total: number }
  | { kind: 'none'; term: string }
export declare function exportsOf(file: string, text: string): DocSymbol[]
export declare function searchDocs(files: DocFiles, term: string): DocResult
export declare function formatResult(result: DocResult): string
