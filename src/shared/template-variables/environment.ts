/**
 * Die Variablen der Umgebung (cli-aufrufe/36, Q12). `projekt`/`project` vereint
 * `{{project}}` der Setup-Vorlagen mit dem Namen der Umgebung beim Start.
 */
import { worktreeNameOf } from '../git/branches'
import type { TemplateContext, TemplateVariable } from './types'

export const environmentVariables: readonly TemplateVariable[] = [
  {
    id: 'project',
    names: { de: 'projekt', en: 'project' },
    description: 'project',
    context: 'environment',
    uses: [{ use: 'setup' }, { use: 'start' }, { use: 'cli' }],
    resolve: ({ setup, environment }) => setup?.project ?? environment?.name
  },
  {
    id: 'environment',
    names: { de: 'umgebung', en: 'environment' },
    description: 'environment',
    context: 'environment',
    uses: [{ use: 'start' }, { use: 'cli' }],
    resolve: ({ environment }) => environment?.path
  }
]

/** Die Umgebung im Kontext: der Name ihres Ordners und ihr Pfad. */
export const environmentContext = (path: string): NonNullable<TemplateContext['environment']> => ({
  name: worktreeNameOf(path) ?? path,
  path
})
