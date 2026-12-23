/**
 * Die Grammatik der Namen (Spec cli-aufrufe „Vorlagenvariablen“):
 * Kleinbuchstaben, Ziffern und `-`, dazu das Präfix `baustein:` für Bausteine
 * des Prompt-Katalogs. Ein Name außerhalb ist Text, keine Variable; die
 * Workflow-Knoten behalten ihr eigenes `quelle.feld`.
 */
const NAME = '(?:baustein:)?[a-z][a-z0-9-]*'

/** `{{name}}` nach der Grammatik; ein Treffer je Platzhalter, Gruppe 1 ist der Name. */
export const placeholderPattern = (): RegExp => new RegExp(`\\{\\{(${NAME})\\}\\}`, 'g')

export const isVariableName = (name: string): boolean => new RegExp(`^${NAME}$`).test(name)
