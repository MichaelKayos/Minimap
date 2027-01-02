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
import { refOf, type RemoteMention, type RemoteMentionRef } from '../../../../shared/remote/mentions'
import type { Answer } from './client'
import { patient, settled } from './outcome'

export type Send = (path: string, body?: unknown, left?: AbortSignal) => Promise<Answer>
export type Unread = { reason: 'offline' | 'gone' | 'failed' }
/**
 * `forbidden`: Dem Gerät fehlt das Recht. `unconfirmed`: Ob es ankam, ist offen. Die übrigen Gründe nennt der Rechner
 * (`RemoteInputRefusal`).
 */
export type Delivery =
  | 'done'
  | 'changed'
  | 'gone'
  | 'forbidden'
  | 'unconfirmed'
  | 'offline'
  | 'closed'
  | 'busy'
  | 'unsuited'
  | 'command'
  | 'handed'
  | 'no-file'
  | 'no-name'
  | 'no-item'

export function read<T>(schema: v.GenericSchema<unknown, T>, answer: Answer): T | Unread {
  if ('reason' in answer) return answer
  if (answer.status !== 200) return { reason: answer.status === 404 ? 'gone' : 'failed' }
  const parsed = v.safeParse(v.pipe(v.string(), v.parseJson(), schema), answer.text)
  return parsed.success ? parsed.output : { reason: 'failed' }
}

export async function listSessions(send: Send): Promise<RemoteRow[] | Unread> {
  return read(remoteRows, await patient(() => send(remotePaths.sessions)))
}

export async function readSession(send: Send, id: string): Promise<RemoteView | Unread> {
  return read(remoteView, await patient(() => send(remoteItems.chat + id)))
}

/** Was im Verlauf vor dem Eintrag `before` steht. */
export async function readEarlier(send: Send, id: string, before: number): Promise<RemoteHistory | Unread> {
  return read(remoteHistory, await patient(() => send(historyPath(id, before))))
}

function refusalIn(text: string) {
  const refused = v.safeParse(v.pipe(v.string(), v.parseJson(), remoteRefused), text)
  return refused.success ? refused.output : undefined
}

/** Ohne lesbaren Grund gilt der Stand als veraltet. Scheiterte das Übergeben, kann ein Teil schon angekommen sein. */
function refusedFor(text: string): Delivery {
  const reason = refusalIn(text)?.reason ?? 'changed'
  return reason === 'failed' ? 'unconfirmed' : reason
}

function delivered(answer: Answer): Delivery {
  if ('reason' in answer) return 'offline'
  if (answer.status === 204) return 'done'
  if (answer.status === 409) return refusedFor(answer.text)
  return answer.status === 403 ? 'forbidden' : 'unconfirmed'
}

/** Was an einer Nachricht hängt: Bilder als `data:`-Adressen und Textdateien. */
export interface Attached {
  images: readonly string[]
  files: readonly RemoteFile[]
  /** Einträge aus Minimap; zum Rechner geht nur ihre Kennung, von der Ansicht (291) die Stelle. */
  mentions: readonly RemoteMention[]
}
export const nothingAttached: Attached = { images: [], files: [], mentions: [] }

/** Eine Nachricht; `request` bleibt, bis klar ist, dass sie ankam. */
export interface Message extends Attached {
  request: string
  text: string
}

/** So oft fragt das Handy nach einem Abriss nach, ob eine Nachricht ankam. */
const LOST_TRIES = 4

/** Was der Absender unterwegs erfährt. */
interface Heard {
  /** Welche angehängten Einträge es nicht mehr gibt. */
  lost?: ((missing: readonly RemoteMentionRef[]) => void) | undefined
  /** Die Nachricht ist am Rechner und geht nicht mehr verloren (remote-control/358). */
  received?: () => void
}

/**
 * `sequence`: der gezeigte Stand. In einem Terminal muss er noch gelten; in einem Chat entscheidet er nur, ob die Nachricht in
 * den laufenden Auftrag gehört. `lost` erfährt, welche Einträge es nicht mehr gibt.
 */
export async function sendPrompt(
  send: Send,
  target: { id: string; sequence: number },
  { request, text, images, files, mentions }: Message,
  { lost, received }: Heard = {}
): Promise<Delivery> {
  const order = {
    ...{ ...target, request, prompt: text },
    ...(images.length && { images }),
    ...(files.length && { files }),
    ...(mentions.length && { mentions: mentions.map(refOf) })
  }
  const answer = await settled(send, remotePaths.prompt, order, { tries: LOST_TRIES, onReceived: received })
  const missing = 'text' in answer && answer.status === 409 ? refusalIn(answer.text)?.missing : undefined
  if (missing) lost?.(missing)
  const result = delivered(answer)
  return result === 'offline' ? 'unconfirmed' : result
}

export async function sendAction(send: Send, action: RemoteAction): Promise<Delivery> {
  return delivered(await send(remotePaths.action, action))
}

/**
 * Eine Antwort auf eine Anfrage; riss die Verbindung ab, geht sie sofort noch einmal hinaus (remote-control/380). Sie gilt
 * nur dieser einen Anfrage: Eine doppelte teilt am Rechner ihr Ergebnis, eine zu späte bewirkt nichts und heißt `changed`.
 * Dann kann schon die erste angekommen sein. „Alles erlauben“ gilt mehr als einer Anfrage und geht nur einmal hinaus.
 */
export async function sendAnswer(send: Send, action: RemoteAction): Promise<Delivery> {
  const first = await sendAction(send, action)
  if (first !== 'offline' || action.decision === 'allow-all') return first
  const second = await sendAction(send, action)
  return second === 'changed' ? 'unconfirmed' : second
}
