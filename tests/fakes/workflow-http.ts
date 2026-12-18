import type { WorkflowHttp } from '@src/main/ports/workflow-http'

/** Zeichnet die freigegebenen Nutzdaten auf. Zugangsdaten bleiben selbst im Fake unbekannt. */
export function fakeWorkflowHttp(status = 200) {
  const requests: Array<{ target: string; method: string; body: string; authenticated: boolean }> = []
  const port: WorkflowHttp = {
    async send({ target, method, body }, token) {
      requests.push({ target, method, body, authenticated: !!token })
      return { status }
    }
  }
  return { port, requests }
}
