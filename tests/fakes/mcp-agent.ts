/**
 * Der nachgebaute Agent mit MCP-Werkzeugen (agent-driven-interactions/63, docs/electron-testing.md): Liegt
 * `mcp-agent.json` im Testprofil (`{ sessionId, id }`), startet das nachgebaute `claude --bg` mit einem oder mehreren `--mcp-config` statt
 * der Rückfrage nach dem Vertrauen den Spieler `tests/e2e/fixtures/fake-claude-mcp.cjs`: Er startet die Server aus
 * der Datei wie Claude Code und spielt die Aufrufe ab, die der Test an `mcp-agent/calls.jsonl` anhängt. Die Session
 * steht danach in `claude agents --json`. `claude stop` und das Ende der App beenden ihn.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import * as v from 'valibot'
import { parsedJson } from '../../src/shared/workflow/repo-config'

const player = resolve(import.meta.dirname, '../../tests/e2e/fixtures/fake-claude-mcp.cjs')
const requestSchema = v.object({ sessionId: v.string(), id: v.pipe(v.string(), v.regex(/^[\w-]+$/)) })

/** Die laufenden Spieler nach der Kennung für `claude stop`. */
const running = new Map<string, ChildProcess>()

/** Was der Test verlangt: Session und Kennung des Agenten; ohne Datei keiner. */
async function requested(fixtureRoot: string): Promise<v.InferOutput<typeof requestSchema> | undefined> {
  const text = await readFile(join(fixtureRoot, 'mcp-agent.json'), 'utf8').catch(() => undefined)
  if (text === undefined) return undefined
  const read = v.safeParse(requestSchema, parsedJson(text))
  return read.success ? read.output : undefined
}

/** Die Angaben aller `--mcp-config`, ob als `--mcp-config <Datei>` (Studio) oder `--mcp-config=<Datei>` (Q96). */
function mcpConfigsOf(args: readonly string[]): string[] {
  return args.flatMap((arg, index) => {
    if (arg.startsWith('--mcp-config=')) return [arg.slice('--mcp-config='.length)]
    const next = args[index + 1]
    return arg === '--mcp-config' && next !== undefined && !next.startsWith('--') ? [next] : []
  })
}

/** Startet den Spieler für diesen Start, wenn der Test ihn verlangt und der Start Server mitbringt; sonst nichts. */
export async function startMcpAgent(
  fixtureRoot: string,
  args: readonly string[],
  cwd: string | undefined
): Promise<{ sessionId: string; id: string } | undefined> {
  const configs = mcpConfigsOf(args)
  const wanted = configs.length > 0 && (await requested(fixtureRoot))
  const node = process.env['MINIMAP_E2E_NODE']
  if (!wanted || !node) return undefined
  const folder = join(fixtureRoot, 'mcp-agent')
  await rm(folder, { recursive: true, force: true })
  await mkdir(folder, { recursive: true })
  const child = spawn(node, [player, folder, ...configs], {
    cwd: cwd ?? process.cwd(),
    stdio: ['pipe', 'ignore', 'ignore'],
    windowsHide: true
  })
  running.get(wanted.id)?.kill()
  running.set(wanted.id, child)
  child.on('exit', () => {
    if (running.get(wanted.id) === child) running.delete(wanted.id)
  })
  return wanted
}

/** `claude stop` für einen Spieler: Er endet mit seinen Servern. */
export function stopMcpAgent(id: string | undefined): void {
  const child = id === undefined ? undefined : running.get(id)
  child?.stdin?.end()
}
