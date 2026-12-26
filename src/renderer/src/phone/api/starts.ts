/** Eine neue Session beginnen: offene Projekte, Angebot des Rechners und der Start. */
import * as v from 'valibot'
import {
  remoteItems,
  remoteOffer,
  remotePaths,
  remoteProjects,
  remoteStarted,
  type RemoteOffer,
  type RemoteProject,
  type RemoteStart,
  type RemoteStarted,
  type RemoteStartRefusal
} from '../../../../shared/remote'
import type { Answer } from './client'
import { settled } from './outcome'
import { read, type Send, type Unread } from './sessions'

/** `unconfirmed`: Ob die Session begann, ist offen; derselbe Aufruf klärt es. */
export type StartProblem = Omit<RemoteStartRefusal, 'reason'> & {
  reason: RemoteStartRefusal['reason'] | 'unconfirmed'
}

/** 202: Der Rechner arbeitet noch daran. Dieselbe Anfrage wartet weiter und beginnt nichts Neues. */
export async function patient(ask: () => Promise<Answer>): Promise<Answer> {
  let answer = await ask()
  while ('status' in answer && answer.status === 202) answer = await ask()
  return answer
}

export async function listProjects(send: Send): Promise<RemoteProject[] | Unread> {
  return read(remoteProjects, await send(remotePaths.projects))
}

export async function readOffer(send: Send, project: string): Promise<RemoteOffer | Unread> {
  return read(remoteOffer, await patient(() => send(remoteItems.offer + project)))
}

export async function startSession(
  send: Send,
  order: RemoteStart
): Promise<Extract<RemoteStarted, { row: unknown }> | StartProblem> {
  const answer = await settled(send, remotePaths.start, order)
  const status = 'status' in answer ? answer.status : undefined
  if (status === 403) return { reason: 'right' }
  // Abgelehnt, bevor etwas begann: Die Eingabe passt nicht (mehr) zu dem, was der Rechner annimmt.
  if (status === 400) return { reason: 'changed' }
  const started = 'text' in answer && v.safeParse(v.pipe(v.string(), v.parseJson(), remoteStarted), answer.text)
  return status === 200 && started && started.success ? started.output : { reason: 'unconfirmed' }
}
