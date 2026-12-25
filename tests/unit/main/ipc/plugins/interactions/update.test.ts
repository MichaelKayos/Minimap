/**
 * Der Umzug von `minimap-interactions` (agenten-zugriff/28): ein Profil, wie es eine Fassung davor hinterließ, mit
 * einer Session aus `claude --bg` in `interaction-sessions.json`, ihrer Datei für `--mcp-config` und gespeicherten
 * Fragen (`fixtures/agent-driven-interactions/speicher/format-1.json`). Das nächste Wecken schreibt `minimap` unter
 * demselben Pfad; die Session erreicht ihre Fragen wieder, auch nach einem weiteren Neustart der App.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { succeedingDocument } from '@src/main/adapters/app-data/profile-document'
import { createSessionServerFiles, sessionVariables } from '@src/main/agent-api'
import { APP_FILES } from '@src/main/ports/app-data'
import { AGENT_TOKEN_VARIABLE } from '@src/shared/agent-api/caller-tokens'
import { AGENT_DOOR_VARIABLE } from '@src/shared/agent-api/server-identity'
import { asObject } from '@src/shared/util/as-object'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { A, app, B, content, P } from './operations.testutil'

const KEY = 'session-alt-1'

/** Der Speicher der alten Fassung, der Session A in `/projekt` zugeordnet, wie das Gateway sie anlegte. */
const oldQuestions = (): unknown =>
  JSON.parse(
    readFileSync(join(process.cwd(), 'fixtures/agent-driven-interactions/speicher/format-1.json'), 'utf8')
      .replaceAll('/projekte/alpha', P)
      .replaceAll('claude:run-1', 'claude')
      .replaceAll('session-a', A)
  )

function oldProfile() {
  const host = fakeLocalToolHost()
  const server = { command: 'alt', args: ['--minimap-mcp-server=interactions'], env: {} }
  host.configs.set(KEY, JSON.stringify({ mcpServers: { 'minimap-interactions': server } }))
  const files = {
    [APP_FILES.interactions]: oldQuestions(),
    [APP_FILES.interactionSessions]: { [A]: { key: KEY, cwd: P } }
  }
  return { host, files }
}

/** Ein Start der neuen Fassung über diesem Profil. */
function started({ host, files }: ReturnType<typeof oldProfile>, on = { value: true }) {
  const given = app({ files })
  const { appData } = given.memory
  const issue: ReturnType<typeof sessionVariables> = (session) => {
    const issued = sessionVariables(given.tokens, () => P)(session)
    return issued && { ...issued, variables: { ...issued.variables, [AGENT_DOOR_VARIABLE]: 'tuer' } }
  }
  const sessions = createSessionServerFiles({
    server: { command: 'minimap', args: ['--minimap-mcp-server=minimap'] },
    on: () => on.value,
    tokenOf: issue,
    files: host,
    stored: succeedingDocument(appData, APP_FILES.sessionServerFiles, APP_FILES.interactionSessions),
    log: { error: vi.fn() },
    running: async () => true
  })
  const servers = () => asObject(asObject(JSON.parse(host.configs.get(KEY)!))['mcpServers'])
  /** Ruft eine Operation mit dem Token aus der Datei, wie der MCP-Prozess der geweckten Session. */
  const call = (operation: Parameters<typeof given.gate.answer>[0]['operation'], input: object) => {
    const env = asObject(asObject(servers()['minimap'])['env'])
    const caller = given.callerOf({ agentToken: String(env[AGENT_TOKEN_VARIABLE]) })
    return given.gate.answer({ operation, caller, input, folder: P })
  }
  return { ...given, sessions, servers, call }
}

describe('Session aus claude --bg von vor dem Update', () => {
  it('behält ihre Datei, bekommt beim Wecken minimap und erreicht ihre gespeicherte Frage', async () => {
    const old = oldProfile()
    const { sessions, servers, call } = started(old)
    await sessions.wake(A)
    expect([...old.host.configs.keys()]).toEqual([KEY])
    expect(Object.keys(servers())).toEqual(['minimap'])
    await expect(call('interactions.state', { interactionId: 'i2' })).resolves.toMatchObject({
      ok: true,
      value: { interactionId: 'i2', state: 'pending' }
    })
    await expect(call('interactions.create', { requestKey: 'neu-1', content })).resolves.toMatchObject({ ok: true })
  })

  it('ohne Agenten-API steht kein Server in ihrer Datei; sie läuft weiter', async () => {
    const old = oldProfile()
    const { sessions, servers } = started(old, { value: false })
    await sessions.wake(A)
    expect(servers()).toEqual({})
  })

  it('ein weiterer Neustart verliert keine Frage; eine andere Session liest sie nicht', async () => {
    const old = oldProfile()
    const first = started(old)
    await first.sessions.wake(A)
    const listed = await first.call('interactions.list', {})
    const again = started({ host: old.host, files: Object.fromEntries(first.memory.files) as typeof old.files })
    await again.sessions.wake(A)
    await expect(again.call('interactions.list', {})).resolves.toEqual(listed)
    expect(listed).toMatchObject({ value: { interactions: expect.arrayContaining([expect.anything()]) } })
    await expect(again.run(B).answer('interactions.state', { interactionId: 'i2' })).resolves.toMatchObject({
      reason: 'unauthorized'
    })
  })
})
