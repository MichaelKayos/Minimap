// Gemeinsames der Messskripte: Ordner, bereinigte Umgebung, Zeilen lesen, Protokoll des Servers lesen.
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const here = dirname(fileURLToPath(import.meta.url))
export const SERVER = join(here, 'server.mjs')
/** Der Messordner, nie ein Projekt des Nutzers: `SPIKE_DIR`. */
export const ROOT = process.env.SPIKE_DIR
if (!ROOT) throw new Error('SPIKE_DIR fehlt')
export const TOKEN = 'mma_test_dummy'
export const WAKE_TOKEN = 'mma_test_dummy_wake'

/** Ein leerer Lauf-Ordner mit Protokolldatei des Servers. */
export function run(label) {
  const dir = join(ROOT, 'runs', label)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(join(dir, 'work'), { recursive: true })
  const serverLog = join(dir, 'server.jsonl')
  writeFileSync(serverLog, '')
  return {
    dir,
    work: join(dir, 'work'),
    serverLog,
    note: (file, data) =>
      appendFileSync(join(dir, file), (typeof data === 'string' ? data : JSON.stringify(data)) + '\n'),
    server: () =>
      existsSync(serverLog)
        ? readFileSync(serverLog, 'utf8')
            .split('\n')
            .filter(Boolean)
            .map((l) => JSON.parse(l))
        : []
  }
}
/** Die Umgebung ohne alles, was eine umgebende Agenten-Session mitgibt. */
export function cleanEnv(extra = {}) {
  const kept = Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC|CODEX|OPENAI|MINIMAP|SPIKE)/i.test(k))
  return { ...Object.fromEntries(kept), ...extra }
}
/** Der Eintrag, wie `mcp_set_servers` und `--mcp-config` ihn nehmen; `env` nur, wenn genannt. */
export const entry = (log, mark, env) => ({
  type: 'stdio',
  command: process.execPath,
  args: [SERVER, log, mark],
  ...(env && { env })
})
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export async function until(test, ms, step = 250) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(step)) if (test()) return true
  return false
}
/** Beendet nur den eigenen Prozess samt Kindern, nach seiner pid. */
export function killTree(pid) {
  try {
    execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
  } catch {
    /* schon zu Ende */
  }
}
