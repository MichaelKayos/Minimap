/**
 * Fragt den Kern über das Gateway der Werkzeuge „extensions“ (erweiterungen/17): Die Datei des Grants (unter den
 * Nutzerdaten, 0600) nennt, wo das Gateway in diesem Lauf der App lauscht und mit welchem Token. Die App schreibt sie
 * bei jedem Start neu; der MCP-Prozess liest sie bei jeder Frage. Eine Frage je Verbindung, eine Zeile hin, eine
 * zurück. Läuft die App nicht (Datei fehlt, Pipe tot, keine Antwort), ist der Grund `app-not-running`. Steht in der
 * Datei `{ off: true }`, ist die Erweiterungs-Entwicklung aus (erweiterungen/32): `switched-off`, ohne Pipe.
 */
import { readFile } from 'node:fs/promises'
import { connect } from 'node:net'
import * as v from 'valibot'
import type { EventsSinceQuery } from '../../../shared/extension-tools/events-since'
import {
  gatewayReplySchema,
  grantFileSchema,
  type ExtensionToolAnswer,
  type GatewayRequest
} from '../../../shared/extension-tools/tools'

/** So lange wartet eine Frage auf die Antwort; Neuladen startet den Erweiterungs-Host neu. */
const ANSWER_MS = 30_000

const notRunning = { reason: 'app-not-running' } as const

function parsed(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function exchange(address: string, line: string): Promise<string | undefined> {
  return new Promise((done) => {
    let buffer = ''
    const socket = connect(address, () => socket.write(`${line}\n`))
    const finish = (answer: string | undefined) => {
      clearTimeout(timer)
      socket.destroy()
      done(answer)
    }
    const timer = setTimeout(() => finish(undefined), ANSWER_MS)
    socket.setEncoding('utf8')
    socket.on('error', () => finish(undefined))
    socket.on('close', () => finish(undefined))
    socket.on('data', (chunk: string) => {
      buffer += chunk
      const at = buffer.indexOf('\n')
      if (at >= 0) finish(buffer.slice(0, at))
    })
  })
}

export async function askApp(
  grantFile: string | undefined,
  op: GatewayRequest['op'],
  since?: EventsSinceQuery
): Promise<ExtensionToolAnswer> {
  if (!grantFile) return { reason: 'not-granted' }
  const grant = v.safeParse(grantFileSchema, parsed((await readFile(grantFile, 'utf8').catch(() => '')) || ''))
  if (!grant.success) return notRunning
  if ('off' in grant.output) return { reason: 'switched-off' }
  const answer = await exchange(grant.output.address, JSON.stringify({ token: grant.output.token, op, since }))
  const reply = v.safeParse(gatewayReplySchema, answer === undefined ? undefined : parsed(answer))
  return reply.success ? reply.output : notRunning
}
