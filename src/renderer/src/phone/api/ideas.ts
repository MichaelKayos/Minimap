/** Den Draft-PR einer Idee anlegen (remote-control/22): wohin er ginge und der Auftrag dazu. */
import * as v from 'valibot'
import { remoteItems, remotePaths } from '../../../../shared/remote'
import {
  remoteTarget,
  remotePublished,
  type PublishReason,
  type RemoteTarget,
  type RemotePublish
} from '../../../../shared/remote/publish'
import { read, type Send, type Unread } from './sessions'
import { patient } from './starts'

/** `unconfirmed`: Ob er entstand, ist offen; derselbe Aufruf klärt es. */
export type PublishProblem = PublishReason | 'unconfirmed'

export async function readPlace(send: Send, id: string): Promise<RemoteTarget | Unread> {
  return read(remoteTarget, await patient(() => send(remoteItems.place + id)))
}

export async function publishIdea(send: Send, order: RemotePublish): Promise<PublishProblem | undefined> {
  const answer = await patient(() => send(remotePaths.publish, order))
  const status = 'status' in answer ? answer.status : undefined
  // Abgelehnt, bevor etwas geschah: Das Recht fehlt, oder der Auftrag passt nicht mehr zum Rechner.
  if (status === 403 || status === 400) return 'changed'
  const done = 'text' in answer && v.safeParse(v.pipe(v.string(), v.parseJson(), remotePublished), answer.text)
  if (status !== 200 || !done || !done.success) return 'unconfirmed'
  return 'reason' in done.output ? done.output.reason : undefined
}
