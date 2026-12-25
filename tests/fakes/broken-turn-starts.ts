/** Turns, die scheitern, bevor ein Ereignis kommt: Der Prozess könnte trotzdem begonnen haben (AGENT-36). */
import type { AgentTurns } from '@src/main/ports/agent-provider'

const fail = (): never => {
  throw new Error('weg')
}

/** Je Fall sein Name und der Start, der wirft; für `it.each`. */
export const brokenStarts: [string, AgentTurns['startTurn']][] = [
  ['Wurf beim Start', fail],
  ['Wurf beim Holen des Iterators', () => ({ [Symbol.asyncIterator]: fail })]
]
