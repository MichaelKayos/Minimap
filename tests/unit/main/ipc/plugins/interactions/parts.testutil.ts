/**
 * Prüfstand für den Durchstich mit zwei Sessions (agent-driven-interactions/40): der echte Zusammenbau
 * (`composeInteractions` mit Controller und Speicher auf der Platte). Der Agent einer Session ruft die Werkzeuge über
 * `agentController`, den Weg der Operationen des Servers `minimap` (agenten-zugriff/26), mit dem Aufrufer, den das Tor
 * aus dem Token bildet; Token, Tür und Hülle prüft `operations.test.ts`. Antworten gibt der App-Rahmen
 * (`createInteractionFrame`) mit einem Browser-Host-Ersatz statt eines Gastes.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { absolutePath, type AbsolutePath, type SessionId } from '@src/shared/brands'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { pathPlatformFor } from '@src/shared/path-containment'
import { createAppData } from '@src/main/adapters/app-data'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import { composeInteractions } from '@src/main/ipc/plugins/interactions/parts'
import { Scope } from '@src/main/lifecycle'
import { createAppFiles } from '@src/main/host/app-files'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { agentRefusal, createInteractionSettings } from '@src/main/interaction-mcp'
import type { InteractionController } from '@src/main/ports/interaction-controller'
import { fakeBrowserHost } from '@tests/fakes/browser-host'
import { fakePage } from '@tests/fakes/connection'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

/** Ein Werkzeugergebnis, wie es der Agent sieht. */
interface ToolReply {
  isError: boolean
  structured: Record<string, unknown>
}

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

/** Wartet, bis `ready()` gilt; für Zustände nebenläufiger Aufrufe. */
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
 * Beobachtet die Aufrufe, die im Controller ankommen: welche gerade laufen und welche Sessions ein abgebrochenes
 * Signal bekamen. Der Weg der Agenten liest `controller.call` bei jedem Aufruf; der App-Rahmen nutzt es nicht.
 */
function recordCalls(controller: InteractionController) {
  const running: RunningCall[] = []
  const aborted: string[] = []
  const call = controller.call.bind(controller)
  controller.call = async (caller, request, signal) => {
    const entry = { sessionId: caller.sessionId, tool: request.tool, signal }
    running.push(entry)
    const stopped = () => void aborted.push(caller.sessionId)
    signal.addEventListener('abort', stopped, { once: true })
    try {
      return await call(caller, request, signal)
    } finally {
      signal.removeEventListener('abort', stopped)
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

export function startApp() {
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
  const { controller, agentController } = composeInteractions(
    {
      platform: { id: v.parse(v.picklist(['darwin', 'win32', 'linux']), process.platform) }
    },
    {
      profile,
      appFiles,
      log,
      own: lifecycle.own,
      runs: () => []
    }
  )
  const calls = recordCalls(controller)
  let instances = 0
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host: fakeBrowserHost(),
    newInstance: () => `g${++instances}`
  })
  const store = createInteractionStore(appData, Date.now)
  const sessions: { end(): void }[] = []

  /** Der Agent einer Session in einem Lauf; `end` beendet den Lauf und mit ihm seine offenen Aufrufe, wie das Tor. */
  function session(cwd: AbsolutePath, sessionId: SessionId, runId: string, principal = 'claude') {
    const ended = new AbortController()
    const caller = { environmentId: cwd, workdir: cwd, principal, sessionId, runId }
    const opened = {
      async call(tool: string, input: Record<string, unknown> = {}, signal?: AbortSignal): Promise<ToolReply> {
        const request = v.parse(interactionRequestSchema, { tool, input })
        const stop = signal ? AbortSignal.any([ended.signal, signal]) : ended.signal
        const answer = agentRefusal(request) ?? (await agentController.call(caller, request, stop))
        return 'reason' in answer
          ? { isError: true, structured: { ...answer } }
          : { isError: false, structured: { ...answer.value } }
      },
      end: () => ended.abort()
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

  function dispose() {
    for (const each of sessions.splice(0)) each.end()
    frame.dispose()
    lifecycle.dispose()
    rmSync(base, { recursive: true, force: true })
  }

  // Ticket 57: Rahmen und App-Daten für Prüfungen, dass eine Antwort keine Rechte und keine Konfiguration ändert.
  // Ticket 41: der Rückweg eines Kurztyps.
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
    answerQuick
  }
}

export type App = ReturnType<typeof startApp>
