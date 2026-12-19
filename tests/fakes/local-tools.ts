/**
 * Ersatz für das Werkzeugregister der eigenen Schleife (Port `ToolRegistry`, `src/main/ports/local-tools.ts`) für
 * Tests über dem Register: `read_file` liefert einen festen Text, `edit_file` und `write_file` warten auf die
 * Freigabe und schreiben erst mit `apply` (gezählt in `applied`). Jeder Aufruf steht in `calls`.
 */
import { entryPath } from '../../src/shared/brands'
import type { ToolListing, ToolRegistry, ToolStep } from '../../src/main/ports/local-tools'

const listing: ToolListing[] = [
  { name: 'read_file', description: 'Read a file.', inputSchema: { type: 'object' }, source: 'own', approval: 'none' },
  { name: 'list_dir', description: 'List a folder.', inputSchema: { type: 'object' }, source: 'own', approval: 'none' },
  { name: 'search', description: 'Search.', inputSchema: { type: 'object' }, source: 'own', approval: 'none' },
  { name: 'edit_file', description: 'Edit.', inputSchema: { type: 'object' }, source: 'own', approval: 'required' },
  { name: 'write_file', description: 'Write.', inputSchema: { type: 'object' }, source: 'own', approval: 'required' }
]

/** Antworten der lesenden Werkzeuge ohne Freigabe. */
const reads: Record<string, (path: string) => string> = {
  read_file: (path) => `1: # ${path}`,
  list_dir: () => 'README.md',
  search: () => 'README.md'
}

function pathOf(input: unknown): string {
  return typeof input === 'object' && input && 'path' in input ? String(input.path) : ''
}

export function fakeToolRegistry(options: { delay?: () => Promise<void> } = {}) {
  const calls: { name: string; input: unknown; signal: boolean }[] = []
  const applied: string[] = []
  const registry: ToolRegistry = {
    list: () => listing.map((item) => ({ ...item })),
    async call(name, input, context): Promise<ToolStep> {
      calls.push({ name, input, signal: !!context.signal })
      await options.delay?.()
      const path = pathOf(input)
      const read = reads[name]
      if (read) return { kind: 'result', result: { text: read(path) } }
      if (name !== 'edit_file' && name !== 'write_file') return { kind: 'result', result: { reason: 'unknown-tool' } }
      return {
        kind: 'approval',
        preview: { entry: entryPath(path), diff: `--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n-alt\n+neu\n` },
        async apply() {
          applied.push(path)
          return { text: `Edited ${path}.` }
        }
      }
    }
  }
  return { registry, calls, applied }
}
