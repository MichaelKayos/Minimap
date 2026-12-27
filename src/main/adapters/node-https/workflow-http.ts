import { lookup } from 'node:dns/promises'
import { request } from 'node:https'
import { publicIPv4 } from './public-ipv4'
import { pullsEndpoint, workflowEndpoint, type ExternalRequest } from '../../../shared/workflows/external'
import type { WorkflowHttp } from '../../ports/workflow-http'

const denied = { reason: 'denied' } as const
const unknown = { reason: 'unknown' } as const
function headers(input: ExternalRequest, host: string, token: string | undefined) {
  const fields: Record<string, string> = { Host: host, 'User-Agent': 'Minimap-Workflows', Accept: 'application/json' }
  if (input.method !== 'GET') fields['Content-Type'] = 'application/json'
  if (token) fields['Authorization'] = 'Bearer ' + token
  return fields
}

export const workflowHttp: WorkflowHttp = {
  async send(input, token, signal, stillAllowed) {
    const url = workflowEndpoint(input.target)
    if (!url || signal.aborted) return denied
    if (token && (!pullsEndpoint.test(input.target) || input.mode !== 'pull' || input.method !== 'POST')) return denied
    if (input.mode === 'pull' && !token) return denied
    const result = await lookup(url.hostname, { family: 4 }).catch(() => undefined)
    if (!result || !publicIPv4(result.address)) return denied
    if (!(await stillAllowed()) || signal.aborted) return denied
    return new Promise((resolve) => {
      try {
        const req = request(
          {
            hostname: result.address,
            servername: url.hostname,
            port: 443,
            path: url.pathname,
            agent: false,
            method: input.method,
            signal,
            rejectUnauthorized: true,
            headers: headers(input, url.hostname, token)
          },
          (response) => {
            // Kein Weiterleiten und keine fremden Antwortdaten bis zur Oberfläche.
            response.destroy()
            resolve(response.statusCode ? { status: response.statusCode } : unknown)
          }
        )
        req.on('error', () => resolve(unknown))
        req.end(input.body || undefined)
      } catch {
        resolve(unknown)
      }
    })
  }
}
