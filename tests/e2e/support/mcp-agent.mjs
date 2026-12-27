// Der nachgebaute Agent mit MCP-Werkzeugen aus Sicht der Journeys (docs/electron-testing.md, „Agent mit
// MCP-Werkzeugen“): verlangen, auf seine Server warten, Werkzeuge aufrufen, beenden. Der Spieler selbst steht in
// `tests/e2e/fixtures/fake-claude-mcp.cjs`, sein Start in `tests/fakes/mcp-agent.ts`.
import { appendFile, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot, waitUntil } from './harness.mjs'

const folder = join(e2eRoot, 'mcp-agent')
const lines = async (file) => (await readFile(file, 'utf8').catch(() => '')).split('\n').filter(Boolean)

/**
 * Der nächste `claude --bg` mit `--mcp-config` startet den Spieler als Session `sessionId` mit Kennung `id`. Der
 * Ordner eines früheren Spielers geht vorher weg, damit `agentTools` nicht dessen `ready.json` liest.
 */
export async function requestAgent(sessionId, id) {
  await rm(folder, { recursive: true, force: true })
  await writeFile(join(e2eRoot, 'mcp-agent.json'), JSON.stringify({ sessionId, id }))
}

/** Beendet den Spieler und nimmt die Anforderung zurück. */
export async function clearAgent() {
  await writeFile(join(folder, 'stop'), '').catch(() => undefined)
  await rm(join(e2eRoot, 'mcp-agent.json'), { force: true })
}

/** Die Werkzeuge je Server, sobald der Spieler alle Server gestartet hat. */
export async function agentTools() {
  const ready = await waitUntil(() => readFile(join(folder, 'ready.json'), 'utf8').catch(() => undefined), {
    timeout: 40_000,
    timeoutMsg: 'Der Agent hat seine Server nicht gestartet.'
  })
  return JSON.parse(ready)
}

/** Ein Aufruf des Agenten an `server`; die Antwort `{ isError, value }`, sobald der Spieler sie schrieb. */
export async function agentCall(server, tool, input = {}) {
  const index = (await lines(join(folder, 'calls.jsonl'))).length
  await appendFile(join(folder, 'calls.jsonl'), `${JSON.stringify({ server, tool, input })}\n`)
  return waitUntil(async () => (await lines(join(folder, 'answers.jsonl'))).map((line) => JSON.parse(line))[index], {
    timeout: 40_000,
    timeoutMsg: `Keine Antwort auf ${tool}.`
  })
}

/**
 * Wie `agentCall`, aber wiederholt, solange der Server abweist oder nicht antwortet: Bis die App die Session kennt,
 * wartet ein Aufruf an der Tür; Claude Code fragt nach seiner Zeitgrenze auch noch einmal.
 */
export function agentCallOnceBound(server, tool, input = {}) {
  return waitUntil(
    async () => {
      const answer = await agentCall(server, tool, input)
      return answer.isError ? undefined : answer
    },
    { timeout: 60_000, timeoutMsg: `${tool} blieb abgewiesen.` }
  )
}
