/**
 * Eine Rückfrage mit Antworten zur Wahl: Der Anbieter nennt sie in Teilen, gespeichert und gebunden ist ein einziger
 * Text (`subject`), und die Oberfläche braucht wieder die Teile.
 */
import * as v from 'valibot'
import { subject } from './native-values'

interface Option {
  label: string
  description?: string | undefined
}

/** `multiSelect`: Mehrere Antworten gelten; dann nennt der Text jede, und zur Wahl steht keine einzelne. */
export function questionCard(question: string, options: readonly Option[], multiSelect = false) {
  const labels = options.map(({ label }) => label)
  const lines = options.filter(({ description }) => multiSelect || description)
  const text = [question, ...lines.map(({ label, description }) => (description ? `${label} — ${description}` : label))]
  const card = v.safeParse(subject, text.join('\n'))
  if (!card.success || new Set(labels).size !== labels.length) return undefined
  return { kind: 'question' as const, subject: card.output, ...(!multiSelect && labels.length && { choices: labels }) }
}

/** So kennzeichnet der Agent seine Empfehlung (Prompttext `idea.frame`). */
const recommended = / *\((?:Empfohlen|Recommended)\)$/i

interface Choice {
  /** Was als Antwort zum Agenten geht. */
  value: string
  label: string
  detail?: string
  recommended: boolean
}

/** Die Teile für die Anzeige: die Frage ohne die Zeilen, die nur eine Antwort beschreiben, und die Antworten. */
export function questionParts(card: { subject: string; choices?: readonly string[] | undefined }): {
  question: string
  choices: Choice[]
} {
  const lines = card.subject.split('\n')
  const choices = (card.choices ?? []).map((value) => {
    const at = lines.findIndex((line, index) => index > 0 && line.startsWith(`${value} — `))
    const detail = at < 0 ? undefined : lines.splice(at, 1)[0]!.slice(value.length + 3)
    return {
      value,
      label: value.replace(recommended, ''),
      ...(detail && { detail }),
      recommended: recommended.test(value)
    }
  })
  return { question: lines.join('\n'), choices }
}
