/**
 * Der Weg zur REST-API von GitHub, der sagt, warum eine Anfrage scheitert (workflows/85). Anders als `systemGh` und `askGh`
 * trennt er „gibt es schon“, „gibt es nicht“ und „kein Schreibrecht“ und nimmt eine leere Antwort als gelungen, wie GitHub
 * sie nach dem Löschen gibt.
 */
import * as v from 'valibot'
import type { PrWatchReason } from '../../../shared/pull-request-watch'
import { cliFailure, failureReason, runGh } from './command'

type RequestReason = Exclude<PrWatchReason, 'no-repository'> | 'exists' | 'missing' | 'forbidden'
export type RequestReply = { value: unknown } | { reason: RequestReason }

/** Eine Anfrage; `fields` gehen immer als Text hinaus, nie als Dateiname oder Zahl. */
interface RestRequest {
  method: 'GET' | 'POST' | 'DELETE'
  path: string
  fields?: Readonly<Record<string, string>>
}

/** Führt `gh` mit diesen Argumenten aus; wirft wie `execFile`, `undefined` ohne `gh`. */
export type GhRun = (args: string[]) => Promise<string | undefined>

/**
 * GitHub beantwortet das Schreiben ohne Recht mit 403 oder, damit niemand das Repository errät, mit 404. Die Texte kommen
 * vor dem Code, denn 422 heißt beides: „schon da“ und „nicht da“. Den Körper wertet das nicht aus.
 */
export function requestFailure(error: unknown, method: RestRequest['method']): { reason: RequestReason } {
  const parsed = v.safeParse(cliFailure, error)
  if (!parsed.success) return { reason: 'unavailable' }
  const { stderr } = parsed.output
  const known = failureReason(parsed.output)
  if (known !== 'unavailable') return { reason: known }
  if (/already exists/i.test(stderr)) return { reason: 'exists' }
  if (/does not exist/i.test(stderr)) return { reason: 'missing' }
  if (/HTTP 403/.test(stderr)) return { reason: 'forbidden' }
  if (/HTTP 404/.test(stderr)) return { reason: method === 'GET' ? 'missing' : 'forbidden' }
  return { reason: 'unavailable' }
}

export type GitHubRequest = (request: RestRequest) => Promise<RequestReply>

export function createRequest(run: GhRun = runGh): GitHubRequest {
  return async ({ method, path, fields = {} }) => {
    const pairs = Object.entries(fields).flatMap(([name, value]) => ['-f', name + '=' + value])
    try {
      const stdout = await run(['api', '--hostname', 'github.com', '-X', method, path, ...pairs])
      if (stdout === undefined) return { reason: 'unavailable' }
      return { value: stdout.trim() ? (JSON.parse(stdout) as unknown) : undefined }
    } catch (error) {
      return requestFailure(error, method)
    }
  }
}
