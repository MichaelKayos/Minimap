/**
 * Die erste Nachricht einer Idee vom Handy (remote-control/20): oben die Worte des Nutzers, darunter der Ablauf, den
 * Minimap mitbringt. Er kommt ohne Skills des Projekts aus.
 */
import { fillPlaceholders, type PromptTextOf } from './text-of'

export const composeIdea = (idea: string, area: string, text: PromptTextOf): string =>
  `${idea.trim()}\n\n${fillPlaceholders(text('idea.frame'), { area })}`

/** Die Antwort auf eine Frage des Autopiloten (remote-control/25): der Pull Request, die Frage als Zitat, die Antwort. */
export function composeAnswer(
  answer: string,
  { number, title, branch, question }: { number: number; title: string; branch: string; question: string },
  text: PromptTextOf
): string {
  const quote = question.split('\n').map((line) => `> ${line}`.trimEnd())
  const frame = fillPlaceholders(text('idea.answer'), { number: String(number), branch })
  return [`#${number} ${title}`, ...(question ? [quote.join('\n')] : []), answer.trim(), frame].join('\n\n')
}

/**
 * Eine Nachricht von `composeIdea` oder `composeAnswer` ohne den Ablauf dahinter; jeder andere Text bleibt, wie er ist.
 * Auch die erste eines Gesprächs: Früher stand sein Rahmen mit im Verlauf.
 */
export function ideaTask(message: string, text: PromptTextOf): string {
  for (const id of ['main.frame', 'idea.frame', 'idea.answer'] as const) {
    const opening = text(id).split('{{', 1)[0]!
    const at = opening.trim() ? message.indexOf(`\n\n${opening}`) : -1
    if (at >= 0) return message.slice(0, at)
  }
  return message
}
