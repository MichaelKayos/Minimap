/**
 * Der MCP-Prozess `minimap-interactions` als eigene Datei für Node allein: Einstieg
 * `tests/support/interactions-mcp-entry.ts`, gebündelt mit allen Abhängigkeiten. In der App
 * startet `claude` stattdessen das Programm der App mit `--minimap-mcp-server=interactions`
 * (`src/main/adapters/mcp-server-process.ts`); das prüft für „extensions“ der Test des gebauten
 * Hauptbündels (`tests/unit/main/app/mcp-server-mode.test.ts`). Der Host bekommt dieses Skript als
 * `entry` und `process.execPath` (Node) als Programm; Node überliest die Schalter dahinter.
 */
import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const folder = join(tmpdir(), `minimap-interactions-server-${process.pid}-${process.env['VITEST_POOL_ID'] ?? '0'}`)
const entry = fileURLToPath(new URL('../../../support/interactions-mcp-entry.ts', import.meta.url))

/** Wo das gebündelte Skript liegt. */
export const SERVER_SCRIPT = join(folder, 'server.mjs')

/** Bündelt das Skript nach `SERVER_SCRIPT`. */
export async function bundleServer(): Promise<void> {
  await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      ssr: entry,
      outDir: folder,
      emptyOutDir: true,
      minify: false,
      rollupOptions: { output: { format: 'es', entryFileNames: 'server.mjs' } }
    },
    ssr: { noExternal: true, target: 'node' }
  })
}

export function removeServer(): void {
  rmSync(folder, { recursive: true, force: true })
}
