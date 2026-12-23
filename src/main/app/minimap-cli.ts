/**
 * Das Programm `minimap` (agenten-zugriff/16, ADR 0034): ein eigenes schlankes Node-SEA-Programm wie `inbox`
 * (`scripts/package/minimap-cli-*.mjs`). Es kennt den Katalog, die Tür und die Wörter, sonst nichts von der App.
 * Befehle, Flags und Hilfe kommen aus dem Katalog (`shared/agent-api/cli-face.ts`).
 *
 * Ablauf: Hilfe; unbekannter Befehl und Eingabe nach dem Schema (Exitcode 2) ohne Frage an die App; dann die Tür.
 * Ohne laufende App antwortet eine Operation sofort `app-not-running` (Exitcode 5); das Programm startet die App nie.
 * Tokens kommen aus `MINIMAP_AGENT_TOKEN` und `MINIMAP_CLIENT_TOKEN`, der Ordner aus `--folder` oder dem
 * Arbeitsordner, die Sprache aus dem System.
 *
 * Nahtstellen für später:
 * - **Ohne App** (`needsApp: false`): `local` beantwortet eine Operation im Programm selbst; heute gibt es keine
 *   solche, darum geht jede über die Tür.
 *
 * Bilder (agenten-zugriff/09): Eine Operation mit Bild verlangt `--out <datei>|-` (`parseCli`). `--out <datei>` schreibt
 * das erste Bild der Antwort in die Datei (relativ zum Arbeitsordner), Text oder Hülle wie sonst auf stdout; `--out -`
 * schreibt die Bytes auf stdout, Text oder Hülle dann auf stderr. Scheitert das Schreiben: `out-failed`. Das Programm
 * schreibt sonst nichts auf die Platte, die App gar nichts.
 */
import { writeFile } from 'node:fs/promises'
import { ecsCli } from '../../shared/studio/ecs-operations'
import { resolve } from 'node:path'
import { AGENT_OPERATIONS } from '../../shared/agent-api/catalog'
import { cliHelp, cliLanguage, cliOutput, parseCli, type CliOutput } from '../../shared/agent-api/cli-face'
import type { OperationCatalog } from '../../shared/agent-api/define-operation'
import {
  doorReplyOf,
  doorReplyOfAsked,
  doorRequest,
  refusedReply,
  type DoorReply
} from '../../shared/agent-api/door-frames'
import type { AgentApiAnswer } from '../../shared/agent-api/mcp-face'
import { AGENT_DOOR_VARIABLE } from '../../shared/agent-api/server-identity'
import { messagesFor } from '../../shared/i18n'
import { agentDoorClient, defaultDoorFile } from '../adapters/agent-api-door/client'
import { platform } from '../adapters/platform'
import { tokensFromEnvironment } from '../agent-api'
import type { AgentDoorClient } from '../ports/agent-api-door'

/** Eine Operation, die das Programm ohne App beantwortet (`needsApp: false`). */
type LocalOperation = (input: unknown, folder: string) => Promise<AgentApiAnswer>

export interface MinimapCliRun {
  /** Die Argumente ohne Programmnamen. */
  argv: readonly string[]
  env: Readonly<Record<string, string | undefined>>
  cwd: string
  /** Die Sprache des Systems (`Intl.DateTimeFormat().resolvedOptions().locale`). */
  locale: string
  /** Ohne: die Tür aus `MINIMAP_AGENT_DOOR` oder der Datei der App. */
  door?: AgentDoorClient
  operations?: OperationCatalog
  local?: Readonly<Record<string, LocalOperation>>
  /** Schreibt das Bild an den Ort aus `--out`; ohne Angabe `fs.writeFile`. */
  writeFile?: (path: string, bytes: Uint8Array) => Promise<void>
}

/** Die Tür, die das Programm ohne Angabe fragt. */
function doorOf(env: MinimapCliRun['env']): AgentDoorClient {
  return agentDoorClient({ address: env[AGENT_DOOR_VARIABLE], file: defaultDoorFile(platform.id, env) })
}

async function askDoor(door: AgentDoorClient, frame: object): Promise<DoorReply> {
  return doorReplyOfAsked(await door.ask(frame))
}

/** Ein Aufruf des Programms: was es ausgibt und mit welchem Exitcode es endet. */
export async function runMinimapCli(run: MinimapCliRun): Promise<CliOutput> {
  // Der bestehende öffentliche Studio-Befehl arbeitet ausschließlich auf gelieferten Daten.
  // Auch das eigenständige Programm verwendet genau den Handler des App-Einstiegs.
  if (!run.operations && run.argv[0] === 'ecs') {
    const reply = ecsCli(run.argv.slice(1))
    return { stdout: JSON.stringify(reply) + '\n', stderr: '', exitCode: 'reason' in reply ? 1 : 0 }
  }
  const operations = run.operations ?? AGENT_OPERATIONS
  const words = messagesFor(cliLanguage(run.env, run.locale)).agentCli
  const request = parseCli(operations, run.argv)
  if (request.kind === 'help') {
    return { stdout: cliHelp(operations, words, request.command), stderr: '', exitCode: 0 }
  }
  if (request.kind === 'refused') return cliOutput(refusedReply(request.reason), request.json, words)
  const { operation } = request.command
  const folder = resolve(run.cwd, request.folder ?? '.')
  const local = operation.needsApp ? undefined : run.local?.[operation.id]
  if (local) return cliOutput(doorReplyOf(await local(request.input, folder)), request.json, words)
  const tokens = tokensFromEnvironment(run.env)
  const frame = doorRequest({
    operation: operation.id,
    input: request.input,
    tokens: { agent: tokens.agentToken, client: tokens.clientToken },
    folder
  })
  const reply = await askDoor(run.door ?? doorOf(run.env), frame)
  if (request.out === undefined) return cliOutput(reply, request.json, words)
  const write = run.writeFile ?? ((path: string, bytes: Uint8Array) => writeFile(path, bytes))
  return imageOutput(reply, { out: request.out, cwd: run.cwd, json: request.json, write }, words)
}

interface ImageTarget {
  out: string
  cwd: string
  json: boolean
  write: (path: string, bytes: Uint8Array) => Promise<void>
}

/** Das erste Bild der Antwort als Bytes; eine Antwort ohne Bild wird `operation-failed`. */
function imageOf(reply: DoorReply): { answer: DoorReply; bytes?: Uint8Array } {
  const image = reply.ok ? reply.images?.[0] : undefined
  if (image) return { answer: reply, bytes: new Uint8Array(Buffer.from(image.data, 'base64')) }
  return { answer: reply.ok ? refusedReply('operation-failed') : reply }
}

async function written(write: ImageTarget['write'], path: string, bytes: Uint8Array): Promise<boolean> {
  try {
    await write(path, bytes)
    return true
  } catch {
    return false
  }
}

/** Die Antwort einer Operation mit Bild: das Bild an den Ort aus `--out`, dazu Text oder Hülle. */
async function imageOutput(
  reply: DoorReply,
  { out, cwd, json, write }: ImageTarget,
  words: Parameters<typeof cliOutput>[2]
): Promise<CliOutput> {
  const { answer, bytes } = imageOf(reply)
  if (out === '-') {
    const said = cliOutput(answer, json, words)
    return { stdout: bytes ?? '', stderr: `${String(said.stdout)}${said.stderr}`, exitCode: said.exitCode }
  }
  if (!bytes || (await written(write, resolve(cwd, out), bytes))) return cliOutput(answer, json, words)
  return cliOutput(refusedReply('out-failed'), json, words)
}
