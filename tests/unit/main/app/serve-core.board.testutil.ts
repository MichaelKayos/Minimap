/**
 * Der Kern ohne Fenster (`minimap serve`) für die Operationen des Boards, gefragt mit der CLI über die Tür: je Ordner ein
 * Client-Token, vorab erteilt. Für jede Gruppe des Boards dieselbe Bühne (workflow-board/67, 71, 79).
 */
import { EventEmitter } from 'node:events'
import { cpSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { onTestFinished, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { platform } from '@src/main/adapters/platform'
import { createClientTokens } from '@src/main/agent-api'
import type { AppParts } from '@src/main/app/app-parts'
import { runMinimapCli } from '@src/main/app/minimap-cli'
import { serveCore } from '@src/main/app/serve-core'
import { absolutePath } from '@src/shared/brands'
import { memoryAgentDoor } from '@tests/fakes/agent-door'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { stdioClient } from '@tests/support/agent-api-faces'
import { fakeShell, parts, run, settle } from './compose-fakes'

/** Ein Projektordner mit den Tickets aus `fixtures/workflow-tracker/`. */
export function project(): string {
  const folder = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-board-')))
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }))
  cpSync(join(process.cwd(), 'fixtures/workflow-tracker/tracker'), join(folder, '.scratch'), { recursive: true })
  return folder
}

export interface CliAnswer {
  ok: boolean
  reason?: string
  result: Record<string, unknown>
}

/** Startet den Kern mit einem Token je Ordner bis zur Stufe `level`; ohne Stufe ist nichts erteilt. */
export async function serveFolders(
  folders: readonly string[],
  {
    level = 'control',
    over = {},
    shell = fakeShell()
  }: {
    level?: 'view' | 'see' | 'control' | undefined
    over?: Partial<AppParts>
    shell?: ReturnType<typeof fakeShell>
  } = {}
) {
  const clientTokenFile = memoryClientTokenFile()
  const clients = createClientTokens({ file: clientTokenFile, endAllOf: () => {}, now: () => 1_000 })
  await clients.load()
  const tokens = new Map<string, string>()
  const agentApiAccess: Record<string, Record<string, string>> = {}
  for (const folder of folders) {
    const created = await clients.create('Skript', absolutePath(folder))
    if ('reason' in created) throw new Error(created.reason)
    tokens.set(folder, created.token)
    if (level) agentApiAccess[folder] = { [`client:${created.entry.clientId}`]: level }
  }
  writeFileSync(join(run.folder, 'settings.json'), JSON.stringify({ agentApiAccess }))
  const door = memoryAgentDoor()
  const app = serveCore(
    {
      ...{ ...parts(platform.id), files: environmentFiles, agentDoorHost: () => door.host },
      clientTokenFile: () => clientTokenFile,
      ...over
    },
    shell.shell,
    { onLine: () => {}, onEnd: () => {}, onSignal: () => {}, say: () => {} }
  )
  onTestFinished(() => app.dispose())
  await settle()
  const base = (folder: string, cwd: string) => ({
    ...{ cwd, locale: 'de', door: door.client },
    env: { MINIMAP_CLIENT_TOKEN: tokens.get(folder) ?? '' }
  })
  return {
    app,
    /** Ein Aufruf mit dem Token von `folder`, aus dem Arbeitsordner `cwd`. */
    async ask(folder: string, args: readonly string[], cwd = folder): Promise<CliAnswer> {
      const said = await runMinimapCli({ argv: [...args, '--json'], ...base(folder, cwd) })
      return JSON.parse(String(said.stdout)) as CliAnswer
    },
    /** Der Server `minimap` über stdio mit dem Token von `folder`: ruft jede Operation, auch eine ohne eigenes Werkzeug. */
    mcp(folder: string) {
      const ending: (() => unknown)[] = []
      onTestFinished(async () => {
        for (const end of ending) await end()
      })
      const { env, door } = base(folder, folder)
      const call = stdioClient(door, env, folder, ending)
      return async (operation: string, input: object = {}) =>
        (await call('call-operation', { operation, input })) as CliAnswer
    },
    /** Dasselbe für eine Operation mit Bild: die Bytes, die die CLI ausgibt. */
    image: (folder: string, args: readonly string[]) =>
      runMinimapCli({ argv: [...args, '--out', '-'], ...base(folder, folder) }),
    /** Ein Strom: jede Zeile, sobald sie da ist; `stop` ist Strg+C. */
    follow(folder: string, args: readonly string[]) {
      const signals = new EventEmitter()
      const lines: CliAnswer[] = []
      const outlet = {
        signals,
        leave() {},
        async write(text: string) {
          lines.push(JSON.parse(text) as CliAnswer)
          return true
        }
      }
      const ended = runMinimapCli({ argv: [...args, '--json'], ...base(folder, folder), outlet })
      return {
        lines,
        ended,
        next: (count: number) =>
          vi.waitFor(
            () => {
              if (lines.length < count) throw new Error(`Erst ${lines.length} von ${count} Zeilen.`)
              return lines[count - 1]!
            },
            { timeout: 5_000 }
          ),
        async stop() {
          signals.emit('SIGINT')
          return ended
        }
      }
    }
  }
}
