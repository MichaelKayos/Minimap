/** Gemeinsamer Aufbau der Tests des lokalen MCP-Zugangs (Ticket 69): Bestand, Gateway, Pipe und Prozesse. */
import { expect, vi } from 'vitest'
import { createMcpAccess, createWorkContexts } from '@src/main/work-contexts'
import type { FactFiles } from '@src/main/work-contexts/checkout-facts'
import { MCP_TOKEN_VARIABLE } from '@src/shared/work-contexts/mcp-access'
import { absolutePath } from '@src/shared/brands'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { fakeStudioToolHost } from '@tests/fakes/studio-tool-host'
import { sid } from '@tests/fakes/session-id'

/** Ordner ohne Repository, je ein eigenes Projekt. */
export const files: FactFiles = {
  kind: async () => undefined,
  readText: async () => undefined,
  realPath: async (path) => path,
  directoryId: async (path) => 'id:' + path
}
export const env = absolutePath('/projekt/a')
export const user = { kind: 'user' } as const
export const goal = { id: 'c3a1b2d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', section: 'goal', text: 'Ziel' }
export const task = { id: 'a1b2c3d4-0000-4000-8000-000000000001', section: 'open-tasks', text: 'P1 Prüfen' }
export const note = { id: 'a1b2c3d4-0000-4000-8000-000000000003', section: 'notes', text: 'privat' }
export const denied = (cause: string) => ({ reason: 'denied', cause })
export const valueOf = <T>(reply: { value: T } | object): T => {
  if (!('value' in reply)) throw new Error(JSON.stringify(reply))
  return reply.value
}

/** Zwei Terminal-Sessions im selben Ordner, je mit eigenem Prozess; `n1` ist eine native Session. */
export const TERMINALS: Record<string, { instance: string; cwd: string; pid: number }> = {
  t1: { instance: 'claude', cwd: `${env}/wt`, pid: 41 },
  t2: { instance: 'claude', cwd: `${env}/wt`, pid: 42 }
}

export async function setup() {
  let clock = 1000
  let ids = 0
  const contexts = createWorkContexts(
    memoryWorkContextStore(() => clock),
    files,
    () => clock
  )
  const made = valueOf(
    await contexts.as(user).create(env, {
      operationId: crypto.randomUUID(),
      title: 'Stand',
      entries: [goal, task, note],
      provenance: { origin: 'user' },
      template: 'feature'
    })
  )
  const host = fakeStudioToolHost()
  const listen = vi.spyOn(host, 'listen')
  const writeConfig = vi.spyOn(host, 'writeConfig')
  const changed = vi.fn()
  const broadcast = vi.fn()
  const access = createMcpAccess({
    contexts,
    host,
    now: () => clock,
    token: () => `token-${++ids}`,
    id: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`,
    platform: 'posix',
    terminalOf: async (environment, session) => {
      const terminal = environment === env ? TERMINALS[session] : undefined
      return terminal && { instance: terminal.instance, cwd: terminal.cwd }
    },
    verify: async (session, ppid) => TERMINALS[session]?.pid === ppid,
    changed,
    broadcast
  })
  /** Das Token aus der Datei für `--mcp-config` der Bindung; leer, wenn keines wartet. */
  const tokenOf = (binding: { config?: string | undefined }): string => {
    const key = /([^/]+)\.json$/.exec(binding.config ?? '')?.[1]
    const text = key === undefined ? undefined : host.configs.get(key)
    if (text === undefined) throw new Error('keine Datei')
    const config = JSON.parse(text) as { mcpServers: Record<string, { env: Record<string, string> }> }
    return config.mcpServers['minimap-work-contexts']!.env[MCP_TOKEN_VARIABLE]!
  }
  const started = new Set<string>()
  /**
   * Zugang für eine Terminal-Session: beim ersten Mal ein Start mit Zugang, den der Start bindet;
   * danach neu aktivieren wie in der Rechteansicht.
   */
  const open = async (session: 't1' | 't2') => {
    if (started.has(session)) return access.activate(env, session)
    started.add(session)
    const launch = await access.start(env, absolutePath(TERMINALS[session]!.cwd))
    if (!launch) throw new Error('kein Start')
    launch.bind(sid(session))
    const binding = (await access.list(env)).find((item) => item.session === session && item.state === 'waiting')
    return { value: binding! }
  }
  let next = 0
  /** Ein MCP-Prozess an der Pipe: löst ein und ruft Werkzeuge mit fortlaufender JSON-RPC-ID. */
  const process = (ppid: number, cwd = `${env}/wt`) => {
    const pipe = host.connect()
    let call = 0
    return {
      redeem: (token: string) => pipe.send({ op: 'redeem', id: ++next, token, pid: 99, ppid, cwd }),
      call: (tool: string, input: object = {}) => pipe.send({ op: 'call', id: ++call, tool, input }),
      close: () => pipe.close()
    }
  }
  /** Aktiviert, löst ein und erteilt eine Sessionfreigabe am Stand. */
  const bound = async (session: 't1' | 't2', use: 'target' | 'source' = 'target') => {
    const binding = valueOf(await open(session))
    const token = tokenOf(binding)
    const mcp = process(TERMINALS[session]!.pid)
    expect(await mcp.redeem(token)).toMatchObject({ reply: { bound: true } })
    valueOf(await access.grant(env, made.id, binding.id, use))
    clock += 10
    return { binding, mcp, token }
  }
  return {
    contexts,
    access,
    host,
    listen,
    writeConfig,
    changed,
    broadcast,
    id: made.id,
    tokenOf,
    open,
    process,
    bound,
    tick: () => (clock += 10)
  }
}
