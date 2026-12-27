// Startet die Echtprüfung aus Ticket 25: bündelt codex-real.ts mit Vite (Aliasse wie vitest.config.ts) nach
// artifacts/spike-25/ im Worktree (Abhängigkeiten aus node_modules) und führt das Bündel mit TMP/TEMP im
// angegebenen Scratch-Ordner aus. Aufruf: node run.mjs <scratch-ordner> [--turn]
// Ohne --turn antwortet ein lokales Skriptmodell (kein Netz); mit --turn geht ein Zug mit Platzhalter-Token an
// api.openai.com und scheitert ohne Anmeldung.
// Schreibt den Beleg nach evidence/codex-real.json (mit --turn: codex-real-zug.json) (ohne Tokens, Pipe-Namen und Benutzerpfade).
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { build } from 'vite'

const here = import.meta.dirname
const repo = resolve(here, '../../../../..')
const scratch = resolve(process.argv[2] ?? '')
if (!process.argv[2]) throw new Error('Scratch-Ordner fehlt')
const out = join(repo, 'artifacts', 'spike-25')
const temp = join(scratch, 't25-repo')
mkdirSync(temp, { recursive: true })
mkdirSync(join(here, 'evidence'), { recursive: true })

await build({
  configFile: false,
  logLevel: 'warn',
  root: repo,
  resolve: {
    alias: [
      ...['src', 'tests', 'fixtures'].map((dir) => ({ find: `@${dir}`, replacement: join(repo, dir) })),
      // Lokales Skriptmodell statt api.openai.com (nur mit SPIKE25_MODEL_URL, siehe child-process-shim.mjs).
      { find: /^node:child_process$/, replacement: join(here, 'child-process-shim.mjs') }
    ]
  },
  build: {
    ssr: join(here, 'codex-real.ts'),
    outDir: out,
    emptyOutDir: true,
    minify: false,
    rollupOptions: { output: { format: 'es', entryFileNames: 'codex-real.mjs' } }
  },
  ssr: { target: 'node' }
})

const result = spawnSync(process.execPath, [join(out, 'codex-real.mjs')], {
  cwd: repo,
  stdio: 'inherit',
  env: {
    ...process.env,
    TMP: temp,
    TEMP: temp,
    SPIKE25_SCRATCH: scratch,
    SPIKE25_ECHO: join(here, 'echo-mcp.mjs'),
    SPIKE25_SERVER_ENTRY: join(repo, 'tests', 'support', 'interactions-mcp-entry.ts'),
    SPIKE25_EVIDENCE: join(here, 'evidence', process.argv.includes('--turn') ? 'codex-real-zug.json' : 'codex-real.json'),
    ...(process.argv.includes('--turn') && { SPIKE25_TURN: '1' })
  }
})
process.exit(result.status ?? 1)
