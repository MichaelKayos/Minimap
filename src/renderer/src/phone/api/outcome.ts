/**
 * Ein Auftrag mit Kennung, bis feststeht, wie er ausging (remote-control/54): Solange der Rechner daran arbeitet oder die
 * Verbindung abriss, geht nur die Kennung noch einmal hinaus. Erst wenn er sie nicht kennt, der ganze Auftrag.
 */
import * as v from 'valibot'
import { remotePaths } from '../../../../shared/remote'
import { startProgress, type StartProgress } from '../../../../shared/remote/start-steps'
import type { Answer } from './client'
import type { Send } from './sessions'

/** Pause, wenn auch die Nachfrage abriss. Nach dem ersten Abriss geht sie sofort hinaus: Oft schloss nur eine ruhende Verbindung. */
const AGAIN_MS = 2_000

const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, AGAIN_MS))

/** 202: Der Rechner arbeitet noch daran. Dieselbe Anfrage wartet weiter und beginnt nichts Neues. */
export async function patient(ask: () => Promise<Answer>): Promise<Answer> {
  let answer = await ask()
  while ('status' in answer && answer.status === 202) answer = await ask()
  return answer
}

const progressJson = v.pipe(v.string(), v.parseJson(), startProgress)

interface Followed {
  /** So oft geht es nach einem Abriss weiter; danach bleibt offen, ob der Auftrag ankam. */
  tries?: number
  /** Erfährt die Schritte eines Starts, wenn der Rechner sie nennt. */
  onProgress?: ((progress: StartProgress) => void) | undefined
  /** Schickt den ganzen Auftrag noch einmal, wenn der Rechner die Kennung nicht kennt. */
  resend?: () => Promise<Answer>
}

/** Meldet die Schritte aus einer Antwort und nennt den laufenden; `undefined`, wenn sie keine nennt. */
function told(text: string, onProgress: Followed['onProgress']): StartProgress['running'] | undefined {
  const progress = v.safeParse(progressJson, text)
  if (!progress.success) return undefined
  onProgress?.(progress.output)
  return progress.output.running
}

async function follow(
  send: Send,
  request: string,
  first: Answer,
  { tries: left = 0, onProgress, resend }: Followed
): Promise<Answer> {
  let seen: StartProgress['running'] | undefined
  let answer = first
  let again = false
  for (;;) {
    if ('reason' in answer ? left <= 0 : answer.status !== 202) return answer
    if ('reason' in answer) {
      left -= 1
      if (again) await pause()
      again = true
    } else seen = told(answer.text, onProgress)
    // Mit dem gezeigten Schritt antwortet der Rechner, sobald der nächste beginnt.
    answer = await send(remotePaths.outcome, { request, ...(seen && { seen }) })
    if (resend && 'status' in answer && answer.status === 404) answer = await resend()
  }
}

export async function settled(
  send: Send,
  path: string,
  order: { request: string },
  parts: Omit<Followed, 'resend'> = {}
): Promise<Answer> {
  const resend = () => send(path, order)
  return follow(send, order.request, await resend(), { ...parts, resend })
}

/** Ein Auftrag von vor dem Neuladen, von dem nur die Kennung blieb; 404: Der Rechner kennt ihn nicht mehr. */
export async function resumed(send: Send, request: string, parts: Omit<Followed, 'resend'> = {}): Promise<Answer> {
  return follow(send, request, await send(remotePaths.outcome, { request, seen: 'checking' }), parts)
}

/** Bittet den Rechner, einen Start abzubrechen, bis er davon weiß; `wanted`: ob der Start noch läuft. */
export async function cancelled(send: Send, request: string, wanted: () => boolean): Promise<void> {
  while (wanted()) {
    const answer = await send(remotePaths.outcome, { request, cancel: true })
    // Der Auftrag selbst ist noch unterwegs, oder die Verbindung riss ab.
    if ('status' in answer && answer.status !== 404) return
    await pause()
  }
}

/** Bis zur eindeutigen Antwort behält derselbe Auftrag seine Kennung. */
export function pendingOrder() {
  let open: { text: string; request: string } | undefined
  return {
    id(order: unknown) {
      const text = JSON.stringify(order)
      if (open?.text !== text) open = { text, request: crypto.randomUUID() }
      return open.request
    },
    clear() {
      open = undefined
    }
  }
}
