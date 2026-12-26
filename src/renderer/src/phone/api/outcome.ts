/**
 * Ein Auftrag mit Kennung, bis feststeht, wie er ausging (remote-control/54): Solange der Rechner daran arbeitet oder die
 * Verbindung abriss, geht nur die Kennung noch einmal hinaus. Erst wenn er sie nicht kennt, der ganze Auftrag.
 */
import { remotePaths } from '../../../../shared/remote'
import type { Answer } from './client'
import type { Send } from './sessions'

/** Pause nach einem Abriss. */
const AGAIN_MS = 2_000

const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, AGAIN_MS))

/** `tries`: So oft geht es nach einem Abriss weiter; danach bleibt offen, ob der Auftrag ankam. */
export async function settled(send: Send, path: string, order: { request: string }, tries = 0): Promise<Answer> {
  let left = tries
  let answer = await send(path, order)
  for (;;) {
    if ('reason' in answer) {
      if (left <= 0) return answer
      left -= 1
      await pause()
    } else if (answer.status !== 202) return answer
    answer = await send(remotePaths.outcome, { request: order.request })
    if ('status' in answer && answer.status === 404) answer = await send(path, order)
  }
}
