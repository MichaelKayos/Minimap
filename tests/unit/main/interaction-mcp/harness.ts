/**
 * Prüfstand für die Werkzeuge der Interaktionsseiten ohne Modell: Aufrufe wie die der Operationen
 * (`src/main/ipc/plugins/interactions/operations.ts`), geprüft mit denselben Schemas, vor einem Controller nach Wahl
 * (Fake oder Buch aus 01). Den Weg davor, Token, Tür und Hülle, prüft `ipc/plugins/interactions/operations.test.ts`.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { agentRefusal } from '@src/main/interaction-mcp'
import type {
  InteractionAnswer,
  InteractionCaller,
  InteractionController
} from '@src/main/ports/interaction-controller'
import { absolutePath } from '@src/shared/brands'
import { docsPathOf } from '@src/shared/interactions/docs/paths'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { inputBreach } from '@src/shared/interactions/reasons'
import { sid } from '../../../fakes/session-id'

export const sessionA = sid('11111111-1111-4111-8111-111111111111')
export const sessionB = sid('22222222-2222-4222-8222-222222222222')

/** Ein Werkzeugergebnis, wie es der Agent sieht. */
interface ToolReply {
  isError: boolean
  structured: Record<string, unknown>
  text: string
}

interface Agent {
  caller: InteractionCaller
  /** Ein abgebrochener Aufruf scheitert wie am MCP-Client; sein Ergebnis sieht der Agent nicht mehr. */
  call(name: string, args?: Record<string, unknown>, signal?: AbortSignal): Promise<ToolReply>
  /** Der Lauf endet: Offene Aufrufe brechen ab, ihr Ergebnis kommt noch an. */
  close(): void
}

/** Eine neue leere Umgebung. */
const newRoot = () => absolutePath(mkdtempSync(join(tmpdir(), 'minimap-interactions-')))

/** Ruft den Controller wie das Tor; `root` ist die Umgebung, ohne Angabe eine neue. */
export async function startHarness(controller: InteractionController, root = newRoot()) {
  const agents: Agent[] = []

  /** Prüft die Eingabe wie das Tor und ruft den Controller. */
  function answerOf(caller: InteractionCaller, tool: string, input: object, signal: AbortSignal) {
    const read = v.safeParse(interactionRequestSchema, { tool, input })
    if (read.success) return agentRefusal(read.output) ?? controller.call(caller, read.output, signal)
    const refusal = inputBreach(read.issues)
    return { ...refusal, path: refusal.path?.replace(/^\/input/, '') ?? '' }
  }

  /** Ein Lauf mit Session, Lauf und Principal, wie sie sonst aus seinem Token kommen. */
  async function agent(sessionId = sessionA, runId = 'run-1', principal = 'claude'): Promise<Agent> {
    const ended = new AbortController()
    const made: Agent = {
      caller: { environmentId: root, workdir: root, principal, sessionId, runId },
      async call(name, args = {}, signal) {
        const stop = signal ? AbortSignal.any([signal, ended.signal]) : ended.signal
        const reply: InteractionAnswer = await answerOf(made.caller, name, args, stop)
        if (signal?.aborted) throw new Error('abgebrochen')
        const refused = 'reason' in reply
        const docs = refused ? docsPathOf(name, args, reply) : undefined
        const structured: Record<string, unknown> = refused ? { ...reply, ...(docs && { docs }) } : { ...reply.value }
        return { isError: refused, structured, text: JSON.stringify(structured) }
      },
      close: () => ended.abort()
    }
    agents.push(made)
    return made
  }

  async function dispose() {
    for (const each of agents.splice(0)) each.close()
    rmSync(root, { recursive: true, force: true })
  }

  return { root, agent, dispose }
}

export type Harness = Awaited<ReturnType<typeof startHarness>>

/** Eine Auswahlfrage nach vertrag.md mit zwei Optionen. */
export const choice = (requestKey: string, extra: Record<string, unknown> = {}) => ({
  requestKey,
  content: {
    type: 'choice',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  },
  ...extra
})

/** Wartet, bis `ready()` gilt; für Zustände, die sich nebenher einstellen. */
export async function until(ready: () => boolean, ms = 2_000): Promise<void> {
  const end = Date.now() + ms
  while (!ready()) {
    if (Date.now() > end) throw new Error('Zustand nicht erreicht')
    await new Promise((done) => setTimeout(done, 5))
  }
}
