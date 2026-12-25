/**
 * Der Worker eines weiteren Kontos (mehrere-konten/03, R1): ruft das Agent SDK in seiner eigenen Umgebung auf, in der
 * `CLAUDE_CONFIG_DIR` auf den Ordner des Kontos zeigt. Er hält keinen Zustand und beantwortet jede Anfrage einzeln.
 */
import { parentPort } from 'node:worker_threads'
import { agentSdk, type SessionStore } from './session-store'

type Ask = { [Op in keyof SessionStore]: { op: Op; args: Parameters<SessionStore[Op]> } }[keyof SessionStore]
export type StoreRequest = Ask & { id: number }
export type StoreReply = { id: number } & ({ value: unknown } | { error: string })

function answer(request: Ask): Promise<unknown> {
  switch (request.op) {
    case 'listSessions':
      return agentSdk.listSessions()
    case 'getSessionInfo':
      return agentSdk.getSessionInfo(...request.args)
    case 'renameSession':
      return agentSdk.renameSession(...request.args)
    case 'archiveSession':
      return agentSdk.archiveSession(...request.args)
  }
}

const port = parentPort
port?.on('message', (request: StoreRequest) => {
  const send = (reply: StoreReply) => port.postMessage(reply)
  answer(request).then(
    (value) => send({ id: request.id, value }),
    (error: unknown) => send({ id: request.id, error: error instanceof Error ? error.message : String(error) })
  )
})
