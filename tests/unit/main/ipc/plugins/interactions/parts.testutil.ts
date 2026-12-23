/**
 * Prüfstand für den Durchstich mit zwei Sessions (agent-driven-interactions/40):
 * der echte Zusammenbau (`composeInteractions` mit Controller, Speicher auf der
 * Platte, Gateway mit Zufallstoken und Vorbereitung je Lauf), die echte Pipe
 * und echte Dateien für `--mcp-config`. Der simulierte Provider tut, was
 * `claude` mit dieser Datei tut: Er startet den MCP-Prozess als Kindprozess
 * mit Befehl, Argumenten und Umgebung aus der Datei im Ordner der Session und
 * spricht MCP über stdio. Antworten gibt der App-Rahmen
 * (`createInteractionFrame`) mit einem Browser-Host-Ersatz statt eines Gastes.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import * as v from 'valibot'
import { absolutePath, type AbsolutePath, type SessionId } from '@src/shared/brands'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import { INTERACTIONS_SERVER } from '@src/shared/interactions/mcp'
import { pathPlatformFor } from '@src/shared/path-containment'
import { createAppData } from '@src/main/adapters/app-data'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import { interactionsToolHost } from '@src/main/adapters/interactions-mcp/host'
import { composeInteractions } from '@src/main/ipc/plugins/interactions/parts'
import { Scope } from '@src/main/lifecycle'
import { createAppFiles } from '@src/main/host/app-files'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createInteractionSettings } from '@src/main/interaction-mcp'
import type { InteractionController } from '@src/main/ports/interaction-controller'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakePage } from '@tests/fakes/connection'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { SERVER_SCRIPT } from '../../../interaction-mcp/server-bundle.testutil'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

/** Ein Werkzeugergebnis, wie es der Agent sieht. */
interface ToolReply {
  isError: boolean
  structured: Record<string, unknown>
}

const replySchema = v.object({ isError: v.optional(v.boolean()), structuredContent: v.record(v.string(), v.unknown()) })

/** Eine Auswahlfrage als Custom-Seite; zwei Sessions stellen sie mit demselben Wortlaut. */
export const sameQuestion = {
  requestKey: 'navigation',
  title: 'Navigation vergleichen',
  content: {
    type: 'custom',
    package: 'fragen/navigation',
    question: {
      id: 'layout',
      options: [
        { id: 'side', label: 'Seitenleiste' },
        { id: 'top', label: 'Kopfleiste' }
      ]
    }
  }
}

export function interactionId(reply: ToolReply): InteractionId {
  const id = interactionIdFrom(String(reply.structured['interactionId']))
  if (!id) throw new Error('Keine Interaktions-ID')
  return id
}

/** Ein Versprechen, dessen Stand der Test ohne Warten lesen kann. */
export function watched<T>(promise: Promise<T>) {
  const state: { settled: boolean } = { settled: false }
  void promise.then(
    () => (state.settled = true),
    () => (state.settled = true)
  )
  return { promise, state }
}

/** Wartet, bis `ready()` gilt; für Zustände, die über Pipe und Prozessgrenze laufen. */
export async function until(ready: () => boolean, ms = 5_000): Promise<void> {
  const end = Date.now() + ms
  while (!ready()) {
    if (Date.now() > end) throw new Error('Zustand nicht erreicht')
    await new Promise((done) => setTimeout(done, 10))
  }
}

/** Ein Aufruf, der gerade im Controller läuft, mit seinem Abbruchsignal. */
interface RunningCall {
  sessionId: string
  tool: string
  signal: AbortSignal
}

/**
 * Beobachtet die Aufrufe, die über das Gateway im Controller ankommen: welche
 * gerade laufen und welche Sessions ein abgebrochenes Signal bekamen. Das
 * Gateway liest `controller.call` bei jedem Aufruf; der App-Rahmen nutzt es nicht.
 */
function recordCalls(controller: InteractionController) {
  const running: RunningCall[] = []
  const aborted: string[] = []
  const call = controller.call.bind(controller)
  controller.call = async (caller, request, signal) => {
    const entry = { sessionId: caller.sessionId, tool: request.tool, signal }
    running.push(entry)
    signal.addEventListener('abort', () => aborted.push(caller.sessionId), { once: true })
    try {
      return await call(caller, request, signal)
    } finally {
      running.splice(running.indexOf(entry), 1)
    }
  }
  return {
    aborted,
    /** Wie viele Aufrufe dieses Werkzeugs der Session gerade im Controller laufen. */
    running: (sessionId: string, tool: string) =>
      running.filter((each) => each.sessionId === sessionId && each.tool === tool).length
  }
}

export async function startApp() {
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-zwei-sessions-')))
  const userData = join(base, 'daten')
  const projects = { eins: absolutePath(join(base, 'eins')), zwei: absolutePath(join(base, 'zwei')) }
  for (const folder of [userData, projects.eins, projects.zwei]) mkdirSync(folder)
  const errors: unknown[] = []
  const log = {
    error: (_operation: string, error: unknown) => void errors.push(error),
    warn: () => undefined,
    info: () => undefined,
    debug: () => undefined
  }
  const appData = createAppData((file) => join(userData, file), log)
  const profile = interactionProfileOf(appData, log, pathPlatformFor(process.platform))
  const settings = createInteractionSettings(profile.settings)
  settings.setEnabled(projects.eins, true)
  settings.setEnabled(projects.zwei, true)
  const appFiles = createAppFiles({
    userData,
    logs: join(base, 'logs'),
    appPath: base,
    version: '0.0.0',
    packaged: false,
    runtime: 'test'
  })
  const lifecycle = new Scope(log)
  // Wie `host-parts.ts`, nur mit Node statt dem Programm der App als Node.
  const { controller, launch } = composeInteractions(
    {
      platform: { id: v.parse(v.picklist(['darwin', 'win32', 'linux']), process.platform) },
      // Wie `host-parts.ts`: der echte Pfad, sonst gälte jeder Ordner als ein anderer.
      canonicalPath: (path) => realpath(path).catch(() => undefined),
      interactionsTool: (files) =>
        interactionsToolHost({
          folder: files.file('interactions-tool'),
          packaged: files.info().packaged,
          system: process.platform,
          execPath: process.execPath,
          entry: SERVER_SCRIPT
        })
    },
    {
      profile,
      appFiles,
      log,
      own: lifecycle.own,
      places: () => ({ environments: [projects.eins, projects.zwei], rootsOf: () => [] })
    }
  )
  if (!launch) throw new Error('Kein MCP-Prozess in diesem Build')
  const calls = recordCalls(controller)
  let instances = 0
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host: fakeBrowserHost(),
    newInstance: () => `g${++instances}`
  })
  const store = createInteractionStore(appData, Date.now)
  const sessions: { close(): Promise<void> }[] = []

  /** Startet eine Session: Lauf vorbereiten, MCP-Prozess aus dem Eintrag des Laufs, MCP über stdio. */
  async function session(cwd: AbsolutePath, sessionId: SessionId, runId: string) {
    const run = await launch!.prepare({ cwd, sessionId, runId })
    if (!run) throw new Error('Lauf ohne Interaktionen')
    const server = run.servers[INTERACTIONS_SERVER]!
    const transport = new StdioClientTransport({ ...server, cwd, stderr: 'pipe' })
    const client = new Client({ name: 'simulierter-provider', version: '1.0.0' })
    await client.connect(transport)
    const opened = {
      run,
      async call(name: string, args: Record<string, unknown> = {}, signal?: AbortSignal): Promise<ToolReply> {
        const raw = await client.callTool({ name, arguments: args }, undefined, signal ? { signal } : {})
        const reply = v.parse(replySchema, raw)
        return { isError: reply.isError === true, structured: reply.structuredContent }
      },
      /** Der MCP-Prozess stirbt, ohne aufzuräumen. */
      kill: () => process.kill(transport.pid!),
      close: () => client.close()
    }
    sessions.push(opened)
    return opened
  }

  /** Der Nutzer wählt im App-Rahmen eine Option und sendet. */
  async function answer(id: InteractionId, optionId: string, eventId: string) {
    const window = fakePage(1)
    const opened = await frame.open(window, id)
    if (!('tabId' in opened)) throw new Error('reason' in opened ? opened.reason : 'ohne Gast')
    frame.propose(opened.tabId, { kind: 'selection', questionId: 'layout', optionIds: [optionId] })
    const version = controller.book().interactions[id]!.version
    return frame.send(window, id, { action: 'send', version, eventId: eventIdFrom(eventId)!, optionId })
  }

  /** Ticket 41: Der Nutzer wählt in einem Kurztyp im App-Rahmen (ohne Gast) eine Option und sendet. */
  async function answerQuick(id: InteractionId, optionId: string, eventId: string) {
    const window = fakePage(1)
    const opened = await frame.open(window, id)
    if (!('local' in opened)) throw new Error('reason' in opened ? opened.reason : 'kein Kurztyp')
    const version = controller.book().interactions[id]!.version
    const picked = frame.select(window, id, { version, optionId })
    if ('reason' in picked) throw new Error(picked.reason)
    return frame.send(window, id, { action: 'send', version, eventId: eventIdFrom(eventId)!, optionId })
  }

  /** Alles, was zu einer Interaktion gespeichert, gemerkt oder angezeigt ist. */
  function snapshot(environment: string, id: InteractionId) {
    const pending = store.pending(environment)
    return {
      book: controller.book().interactions[id],
      stored: store.latest(environment, id),
      jobs: 'reason' in pending ? pending : pending.filter((each) => each.job.interactionId === id),
      item: frame.items(environment).find((each) => each.interactionId === id)
    }
  }

  async function dispose() {
    for (const each of sessions.splice(0)) await each.close().catch(() => undefined)
    frame.dispose()
    lifecycle.dispose()
    rmSync(base, { recursive: true, force: true })
  }

  // Ticket 57: Rahmen und App-Daten für Prüfungen, dass eine Antwort keine Rechte und keine Konfiguration ändert.
  // Ticket 41: die Vorbereitung je Lauf für den Codex-Adapter und der Rückweg eines Kurztyps.
  return {
    projects,
    userData,
    controller,
    frame,
    errors,
    calls,
    session,
    answer,
    snapshot,
    dispose,
    launch,
    answerQuick
  }
}

export type App = Awaited<ReturnType<typeof startApp>>
