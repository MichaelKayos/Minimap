/**
 * Der MCP-Server „extensions“ (erweiterungen/17) im Test: im selben Prozess, über stdin und stdout wie bei `claude`.
 */
import { PassThrough } from 'node:stream'
import { runExtensionToolsServer } from '@src/main/adapters/extension-tools/server-run'

/** Ein Server wie aus `--mcp-config`; `call` schickt eine Zeile und wartet auf die Antwort mit derselben ID. */
export function extensionToolsServer(env: Record<string, string | undefined>) {
  const stdin = new PassThrough()
  const waiting = new Map<number, (answer: Record<string, unknown>) => void>()
  let next = 1
  const done = runExtensionToolsServer({
    env,
    stdin,
    write(text) {
      for (const line of text.split('\n').filter(Boolean)) {
        const answer = JSON.parse(line) as Record<string, unknown>
        waiting.get(answer['id'] as number)?.(answer)
      }
    }
  })
  const request = (method: string, params: object = {}) =>
    new Promise<Record<string, unknown>>((answered) => {
      const id = next++
      waiting.set(id, answered)
      stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    })
  /** Ein Werkzeug: der Wert als Objekt, oder der Grund (`refused: …`) als Text. */
  const call = async (name: string, input: object = {}) => {
    const { result } = (await request('tools/call', { name, arguments: input })) as {
      result: { isError?: boolean; content: { text: string }[] }
    }
    const text = result.content[0]?.text ?? ''
    return result.isError ? { refused: text } : (JSON.parse(text) as Record<string, unknown>)
  }
  return { request, call, end: () => (stdin.end(), done) }
}
