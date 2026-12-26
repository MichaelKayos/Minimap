/** Die Agenten der offenen Projekte lesen, speichern und freigeben (remote-control/81). */
import * as v from 'valibot'
import { remotePaths } from '../../../../shared/remote'
import {
  agentPath,
  remoteAgentAnswer,
  remoteAgentDone,
  remoteAgentProjects,
  type RemoteAgentAnswer,
  type RemoteAgentDone,
  type RemoteAgentOrder,
  type RemoteAgentProject
} from '../../../../shared/remote/agents'
import { settled } from './outcome'
import { read, type Send, type Unread } from './sessions'
import { patient } from './starts'

export async function listAgents(send: Send): Promise<RemoteAgentProject[] | Unread> {
  return read(remoteAgentProjects, await patient(() => send(remotePaths.agents)))
}

/** `left`: Wer die Ansicht verlässt, wartet nicht weiter. */
export async function readAgent(
  send: Send,
  project: string,
  id: string,
  left: AbortSignal
): Promise<RemoteAgentAnswer | Unread> {
  return read(remoteAgentAnswer, await patient(() => send(agentPath(project, id), undefined, left)))
}

/** `right`: Das Gerät darf das nicht (mehr). */
export type AgentProblem = NonNullable<RemoteAgentDone['reason']> | 'right'
type AgentDone = Omit<RemoteAgentDone, 'reason'> & { reason?: AgentProblem | undefined }

export async function changeAgent(send: Send, order: RemoteAgentOrder): Promise<AgentDone> {
  const answer = await settled(send, remotePaths.agents, order)
  if ('reason' in answer) return { reason: 'uncertain' }
  if (answer.status === 403) return { reason: 'right' }
  // Der Rechner nimmt diese Angaben nicht an; gespeichert ist nichts.
  if (answer.status === 400) return { reason: 'invalid' }
  if (answer.status === 413) return { reason: 'too-large' }
  const done = v.safeParse(v.pipe(v.string(), v.parseJson(), remoteAgentDone), answer.text)
  return answer.status === 200 && done.success ? done.output : { reason: 'uncertain' }
}
