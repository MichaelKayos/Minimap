/**
 * Die Frage des Autopiloten (remote-control/25), wie sie im Ticket steht: erst der Text, darunter eine Liste mit
 * Antworten. Ohne mindestens zwei Antworten gehört die Liste zur Frage.
 */
const ITEM = /^\s*(?:[-*]|\d+[.)])\s+(\S.*)$/

export function askedQuestion(text: string): { kind: 'question'; subject: string; choices: string[] } {
  const lines = text.split('\n')
  const last = lines.findLastIndex((line) => !ITEM.test(line))
  const choices = [...new Set(lines.slice(last + 1).flatMap((line) => ITEM.exec(line)?.[1]?.trim() ?? []))]
  if (last < 0 || choices.length < 2) return { kind: 'question', subject: text, choices: [] }
  return { kind: 'question', subject: lines.slice(0, last + 1).join('\n'), choices }
}
