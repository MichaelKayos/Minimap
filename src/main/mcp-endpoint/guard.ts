/**
 * Die Prüfung jeder Anfrage an den MCP-Endpunkt (mcp-server/03, Q16). Reihenfolge: `Host` gegen DNS-Rebinding,
 * dann `Origin` (ein Browser schickt ihn, ein MCP-Client nicht), dann das Token, zuletzt der Pfad. Wer kein Token
 * hat, erfährt so nicht, welche Pfade es gibt.
 */
import { createHash, timingSafeEqual } from 'node:crypto'
import { hostAllowed, serverOfPath, type McpServerName } from '../../shared/mcp/endpoint'
import type { McpAdmission, McpHttpRequest, McpToolServer } from '../ports/mcp-endpoint'

const BEARER = /^bearer (.+)$/i

const digest = (text: string): Buffer => createHash('sha256').update(text, 'utf8').digest()

/**
 * Ob `authorization` das Token als `Bearer` trägt. Verglichen werden gleich lange Hashes mit `timingSafeEqual`:
 * Die Zeit verrät weder die Länge noch, wie viele Zeichen am Anfang stimmen.
 */
export function tokenMatches(authorization: string | undefined, token: string): boolean {
  const presented = BEARER.exec(authorization ?? '')?.[1] ?? ''
  return timingSafeEqual(digest(presented), digest(token)) && presented.length > 0
}

interface Admission {
  readonly port: number
  /** `undefined`, solange der Token des Rechners nicht gelesen ist: Dann kommt niemand durch. */
  readonly token: string | undefined
  /** Der eingehängte Server eines Pfads; `undefined`: Der Pfad ist reserviert, aber abgeschaltet. */
  server(name: McpServerName): McpToolServer | undefined
}

export function admitRequest(request: McpHttpRequest, { port, token, server }: Admission): McpAdmission {
  if (!hostAllowed(request.host, port)) return { reason: 'forbidden-host' }
  if (request.origin !== undefined) return { reason: 'forbidden-origin' }
  if (token === undefined || !tokenMatches(request.authorization, token)) return { reason: 'unauthorized' }
  const name = serverOfPath(request.path)
  if (!name) return { reason: 'unknown-server' }
  const handler = server(name)
  return handler ? { server: name, handler } : { reason: 'server-disabled' }
}
