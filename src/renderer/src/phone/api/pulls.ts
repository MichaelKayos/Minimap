/**
 * Pull Requests lesen, abgleichen und dem Autopiloten übergeben. Sonst ändert das Handy daran nichts, außer dass der Rechner eine
 * dort gestartete Session mit dem Pull Request verknüpft (`starts.ts`).
 */
import * as v from 'valibot'
import type { HandoverRefusal } from '../../../../shared/pull-request-handover'
import { remoteItems, remotePaths } from '../../../../shared/remote'
import {
  remoteHanded,
  remotePullAnswer,
  remotePullList,
  remotePullSessions,
  remoteWaiting,
  type RemoteHandover,
  type RemotePullAnswer,
  type RemotePullList,
  type RemotePullSessions,
  type RemoteWaiting
} from '../../../../shared/remote/pulls'
import { read, type Send, type Unread } from './sessions'
import { patient } from './starts'

export async function listPulls(send: Send): Promise<RemotePullList | Unread> {
  return read(remotePullList, await patient(() => send(remotePaths.pulls)))
}

/** Welche auf eine Antwort warten; dafür liest der Rechner kaum etwas von GitHub. */
export async function listWaiting(send: Send): Promise<RemoteWaiting | Unread> {
  return read(remoteWaiting, await patient(() => send(remotePaths.waiting)))
}

/** Lässt den Rechner jetzt mit Git und GitHub abgleichen und wartet darauf; wie es ausging, nennt die nächste Liste. */
export async function syncPulls(send: Send): Promise<void> {
  await patient(() => send(remotePaths.sync, {}))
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

/** Übergeben oder zurücknehmen; doppelt schadet nicht. Ohne Rückgabe steht es auf GitHub. */
export async function handOver(send: Send, order: RemoteHandover): Promise<HandoverRefusal | undefined> {
  const answer = await patient(() => send(remotePaths.handover, order))
  const status = 'status' in answer ? answer.status : undefined
  // Das Recht fehlt inzwischen: Geschehen ist nichts.
  if (status === 403) return 'missing'
  const done = 'text' in answer && v.safeParse(v.pipe(v.string(), v.parseJson(), remoteHanded), answer.text)
  return status === 200 && done && done.success ? done.output.reason : 'uncertain'
}
