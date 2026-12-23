/**
 * Die eine Ersetzung für alle Vorlagen (ADR 0046). In einem Durchgang: Ein
 * Wert wird wörtlich eingesetzt und nicht noch einmal gelesen. Unbekanntes
 * bleibt stehen wie heute, ebenso eine Variable, die in dieser Vorlage nicht
 * gilt (ein späterer Schritt, etwa der Worktree, setzt sie ein). Bausteine des
 * Prompt-Katalogs (`{{baustein:…}}`, cli-aufrufe/23) gelten in jeder Vorlage.
 */
import { bausteinText } from './bausteine'
import { placeholderPattern } from './grammar'
import { EMPTY, replaceOnce } from './replace'
import { variableFor } from './registry'
import type { TemplateContext, TemplateUseId, TemplateVariable } from './types'

interface Substituted {
  text: string
  /** Die stehen gebliebenen Namen nach der Grammatik, je einmal, in der Reihenfolge im Text. */
  unknown: string[]
  /** Die IDs der eingesetzten Variablen, je einmal. */
  used: string[]
}

/**
 * Setzt die Variablen ein, die in `use` gelten. Eine bekannte Variable ohne
 * Wert ergibt einen leeren Text; Leerraum am Zeilenende, den sie hinterlässt,
 * fällt weg. Anderer Leerraum bleibt.
 */
export function substitute(text: string, use: TemplateUseId, context: TemplateContext): Substituted {
  const unknown = new Set<string>()
  const used = new Set<string>()
  const filled = replaceOnce(text, placeholderPattern(), (name) => {
    const found = valueFor(name, use, context)
    if (!found) {
      unknown.add(name)
      return undefined
    }
    const { variable } = found
    if (variable) used.add(variable.id)
    return {
      value: found.value ?? EMPTY,
      ...(variable?.takesLineEnd && { swallow: (rest: string) => (/^\r?\n?/.exec(rest)?.[0] ?? '').length })
    }
  })
  return { text: filled, unknown: [...unknown], used: [...used] }
}

/**
 * Der Wert zu einem Namen: ein Baustein des Katalogs (`baustein:…`, nur mit `context.texts`; nicht in `used`) oder
 * eine Variable, die in `use` gilt. `undefined`: Der Name bleibt stehen.
 */
function valueFor(
  name: string,
  use: TemplateUseId,
  context: TemplateContext
): { value: string | undefined; variable?: TemplateVariable } | undefined {
  const baustein = context.texts && bausteinText(name, context.texts)
  if (baustein !== undefined) return { value: baustein }
  const variable = variableFor(name, use)
  return variable && { value: variable.resolve(context), variable }
}
