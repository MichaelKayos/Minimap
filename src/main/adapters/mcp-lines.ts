/**
 * Die Zeilen eines MCP-Servers über stdio (design-studio/24, erweiterungen/17): je Zeile von `stdin` eine Anfrage,
 * je Antwort eine Zeile nach `write`. Endet mit `stdin`, nachdem jede Antwort hinaus ist.
 */
import type { Readable } from 'node:stream'

export interface McpLineIo {
  stdin: Readable
  write(text: string): void
}

export async function serveMcpLines(
  io: McpLineIo,
  answer: (line: string) => Promise<object | undefined>
): Promise<void> {
  let buffer = ''
  const pending: Promise<void>[] = []
  io.stdin.setEncoding('utf8')
  io.stdin.on('data', (chunk: string) => {
    buffer += chunk
    for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
      const line = buffer.slice(0, at).trim()
      buffer = buffer.slice(at + 1)
      if (!line) continue
      pending.push(
        answer(line).then((reply) => {
          if (reply) io.write(`${JSON.stringify(reply)}\n`)
        })
      )
    }
  })
  await new Promise<void>((done) => io.stdin.once('end', done).once('close', done))
  await Promise.all(pending)
}
