/**
 * Pull Requests lesen. Ändern kann das Handy daran nichts, außer dass der Rechner eine dort gestartete Session mit dem
 * Pull Request verknüpft (`starts.ts`).
 */
import { remoteItems, remotePaths } from '../../../../shared/remote'
import {
  remotePullAnswer,
  remotePullList,
  remotePullSessions,
  type RemotePullAnswer,
  type RemotePullList,
  type RemotePullSessions
} from '../../../../shared/remote/pulls'
import { read, type Send, type Unread } from './sessions'
import { patient } from './starts'

export async function listPulls(send: Send): Promise<RemotePullList | Unread> {
  return read(remotePullList, await patient(() => send(remotePaths.pulls)))
}

/** `left`: Wer die Ansicht verlässt, wartet nicht weiter. */
export async function readPull(send: Send, id: string, left: AbortSignal): Promise<RemotePullAnswer | Unread> {
  return read(remotePullAnswer, await patient(() => send(remoteItems.pull + id, undefined, left)))
}

/** Welche Sessions der Liste zu ihm gehören und ob dort eine beginnen kann. */
export async function readPullSessions(
  send: Send,
  id: string,
  left: AbortSignal
): Promise<RemotePullSessions | Unread> {
  return read(remotePullSessions, await patient(() => send(remoteItems.pullSessions + id, undefined, left)))
}
