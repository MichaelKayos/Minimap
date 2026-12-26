/** Sessions lesen und bedienen. Jede Antwort geht durch ein Schema; was nicht passt, gilt als nicht gelesen. */
import * as v from 'valibot'
import {
  historyPath,
  remoteHistory,
  remoteItems,
  remotePaths,
  remoteRefused,
  remoteRows,
  remoteView,
  type RemoteAction,
  type RemoteHistory,
  type RemoteRow,
  type RemoteView
} from '../../../../shared/remote'
import type { RemoteFile } from '../../../../shared/remote/images'
import type { Answer } from './client'
import { settled } from './outcome'

export type Send = (path: string, body?: unknown, left?: AbortSignal) => Promise<Answer>
export type Unread = { reason: 'offline' | 'gone' | 'failed' }
/**
 * `stale`: Die Session hat sich geändert oder das Recht fehlt. `unconfirmed`: Ob es ankam, ist offen. Die übrigen Gründe
 * nennt der Rechner (`RemoteInputRefusal`).
 */
export type Delivery =
  | 'done'
  | 'stale'
  | 'unconfirmed'
  | 'offline'
  | 'closed'
  | 'busy'
  | 'unsuited'
  | 'command'
  | 'handed'

export function read<T>(schema: v.GenericSchema<unknown, T>, answer: Answer): T | Unread {
  if ('reason' in answer) return answer
  if (answer.status !== 200) return { reason: answer.status === 404 ? 'gone' : 'failed' }
  const parsed = v.safeParse(v.pipe(v.string(), v.parseJson(), schema), answer.text)
  return parsed.success ? parsed.output : { reason: 'failed' }
}

export async function listSessions(send: Send): Promise<RemoteRow[] | Unread> {
  return read(remoteRows, await send(remotePaths.sessions))
}

export async function readSession(send: Send, id: string): Promise<RemoteView | Unread> {
  return read(remoteView, await send(remoteItems.chat + id))
}

/** Was im Verlauf vor dem Eintrag `before` steht. */
export async function readEarlier(send: Send, id: string, before: number): Promise<RemoteHistory | Unread> {
  return read(remoteHistory, await send(historyPath(id, before)))
}

/** Ohne lesbaren Grund gilt der Stand als veraltet. Scheiterte das Übergeben, kann ein Teil schon angekommen sein. */
function refusedFor(text: string): Delivery {
  const refused = v.safeParse(v.pipe(v.string(), v.parseJson(), remoteRefused), text)
  const reason = refused.success ? refused.output.reason : 'changed'
  if (reason === 'gone' || reason === 'changed') return 'stale'
  return reason === 'failed' ? 'unconfirmed' : reason
}

function delivered(answer: Answer): Delivery {
  if ('reason' in answer) return 'offline'
  if (answer.status === 204) return 'done'
  if (answer.status === 409) return refusedFor(answer.text)
  return answer.status === 403 ? 'stale' : 'unconfirmed'
}

/** Was an einer Nachricht hängt: Bilder als `data:`-Adressen und Textdateien. */
export interface Attached {
  images: readonly string[]
  files: readonly RemoteFile[]
}

/** Eine Nachricht; `request` bleibt, bis klar ist, dass sie ankam. */
export interface Message extends Attached {
  request: string
  text: string
}

/** So oft fragt das Handy nach einem Abriss nach, ob eine Nachricht ankam. */
const LOST_TRIES = 4

/** `sequence` bindet an den gezeigten Stand: Hat sich die Session seither geändert, nimmt der Rechner nichts an. */
export async function sendPrompt(
  send: Send,
  target: { id: string; sequence: number },
  { request, text, images, files }: Message
): Promise<Delivery> {
  const order = { ...target, request, prompt: text, ...(images.length && { images }), ...(files.length && { files }) }
  const result = delivered(await settled(send, remotePaths.prompt, order, LOST_TRIES))
  return result === 'offline' ? 'unconfirmed' : result
}

export async function sendAction(send: Send, action: RemoteAction): Promise<Delivery> {
  return delivered(await send(remotePaths.action, action))
}
