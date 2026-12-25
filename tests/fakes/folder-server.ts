/** Ein Aufruf beim echten MCP-Server der Ordnerwerkzeuge (agent-inbox/17), im selben Prozess statt über einen Start. */
import { PassThrough } from 'node:stream'
import { runFolderToolsServer } from '@src/main/adapters/folder-tools/server-run'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { ripgrepFolderSearch } from '@src/main/adapters/ripgrep/folder-search'
import { createToolRegistry, folderTools, folderWriteTools } from '@src/main/local-agent'

/** Die Antwort des Servers auf `tools/call`, wie der Client sie weitergibt. */
export async function folderCall(env: Record<string, string>, name: string, input: object): Promise<unknown> {
  const stdin = new PassThrough()
  const lines: string[] = []
  let answered: () => void = () => {}
  const answer = new Promise<void>((resolve) => (answered = resolve))
  const write = (text: string) => {
    lines.push(text)
    answered()
  }
  const done = runFolderToolsServer({ env, stdin, write }, (hooks) =>
    createToolRegistry([
      ...folderTools({ files: environmentFiles, search: ripgrepFolderSearch }),
      ...(hooks ? folderWriteTools(environmentFiles, hooks) : [])
    ])
  )
  stdin.write(
    JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: input } }) + '\n'
  )
  // Das Ende der Eingabe bricht einen laufenden Aufruf ab.
  await Promise.race([answer, done])
  stdin.end()
  await done
  return JSON.parse(lines[0]!).result
}
