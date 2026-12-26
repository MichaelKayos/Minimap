/** Was eine Zeile über ihren Chat sagt: sein Stand als Wort und worauf er wartet. */
import type { RemoteText } from '../../../../shared/i18n/remote'
import type { RemoteRow } from '../../../../shared/remote'
import { sessionStatusWord, waitingWord } from '../../sessions/status'
import { leading } from './session-groups'

/** Bei einer Idee auch, dass ihr Entwurf vollständig ist. */
export const stateWord = ({ idea, status }: RemoteRow, words: RemoteText): string =>
  idea?.complete && status === 'free' ? words.idea.complete : sessionStatusWord(status)

export function waitingText(row: RemoteRow, words: RemoteText): string | undefined {
  const { asks, idea } = row
  if (asks) return asks.kind === 'question' ? asks.subject : words.asks(words[asks.kind], asks.subject)
  if (idea?.question) return idea.question
  const word = waitingWord(row)
  return word && leading(word)
}
