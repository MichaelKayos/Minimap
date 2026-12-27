/**
 * Die Variablen der Setup-Vorlagen (`setup/content/<sprache>/*.md` und
 * Benutzervorlagen in `setup-templates/`). Die Namen sind heute in beiden
 * Sprachen englisch; `{{project}}` steht unter `environment.ts` (`projekt`).
 */
import type { TemplateVariable } from './types'

export const setupVariables: readonly TemplateVariable[] = [
  {
    id: 'tickets',
    names: { de: 'tickets', en: 'tickets' },
    description: 'tickets',
    context: 'environment',
    uses: [{ use: 'setup' }],
    resolve: ({ setup }) => setup?.tickets
  },
  {
    id: 'section',
    names: { de: 'section', en: 'section' },
    description: 'section',
    context: 'environment',
    uses: [{ use: 'setup-agents' }],
    takesLineEnd: true,
    resolve: ({ setup }) => setup?.section
  }
]
