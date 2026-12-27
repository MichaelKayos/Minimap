/**
 * Reiter und Anker in Einstellungen › Workflow › Vorlagen (cli-aufrufe/38, Q13, Q38, Q40), ohne Abhängigkeiten: Den
 * Store der Seite lädt das Fenster früh, das Verzeichnis der Variablen erst mit dem Abschnitt.
 */

/** Die Reiter des Abschnitts. */
export type TemplatesTab = 'templates' | 'prompts' | 'variables'

/** Die Reiter in ihrer Folge; „Prompt-Texte“ füllt cli-aufrufe/25. */
export const TEMPLATES_TABS: readonly TemplatesTab[] = ['templates', 'prompts', 'variables']

/** Der Anker eines Eintrags im Katalog: `id` und `data-setting`, Ziel von `page.open('workflow-templates', …)` (Q40). */
export const VARIABLE_ANCHOR = 'variable-'
export const anchorOf = (id: string): string => `${VARIABLE_ANCHOR}${id}`
