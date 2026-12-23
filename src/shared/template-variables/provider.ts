/** Anbieter und Modell der Session (cli-aufrufe/36, Q12), eingesetzt beim Start; ohne gewähltes Modell leer. */
import type { TemplateVariable } from './types'

export const providerVariables: readonly TemplateVariable[] = [
  {
    id: 'provider',
    names: { de: 'anbieter', en: 'provider' },
    description: 'provider',
    context: 'provider',
    uses: [{ use: 'start' }, { use: 'cli' }],
    resolve: ({ provider }) => provider
  },
  {
    id: 'model',
    names: { de: 'modell', en: 'model' },
    description: 'model',
    context: 'provider',
    uses: [{ use: 'start' }, { use: 'cli' }],
    resolve: ({ model }) => model
  }
]
