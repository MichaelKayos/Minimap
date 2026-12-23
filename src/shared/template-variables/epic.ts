/** Die Variablen einer Session im Epic (Einstieg `epic-session`, workflow-board/57) und der Titel des Epics. */
import { labelsOf } from './labels'
import type { TemplateVariable } from './types'

export const epicVariables: readonly TemplateVariable[] = [
  {
    id: 'epic',
    names: { de: 'epic', en: 'epic' },
    description: 'epic',
    context: 'epic',
    uses: [{ use: 'epic-session' }],
    resolve: ({ epic }) => epic?.id
  },
  {
    id: 'epic-title',
    names: { de: 'epic-titel', en: 'epic-title' },
    description: 'epicTitle',
    context: 'epic',
    uses: [{ use: 'ticket-session' }, { use: 'board-session' }, { use: 'epic-session' }],
    // Im Epic sein Titel; sonst der des Epics aus `epic:` des Features, ohne Eintrag in der Konfiguration die ID.
    resolve: ({ epic, feature, config }) => {
      if (epic) return epic.title
      const id = feature?.epic
      return id ? (config?.epics.find((entry) => entry.id === id)?.title ?? id) : undefined
    }
  },
  {
    id: 'features',
    names: { de: 'features', en: 'features' },
    description: 'features',
    context: 'epic',
    uses: [{ use: 'epic-session' }],
    // Je Feature eine Zeile mit Titel und Spezifikation, sonst Ordner.
    resolve: ({ epic, language }) =>
      epic &&
      (epic.features.length
        ? epic.features
            .map(({ title, path, hasSpec }) => `- ${title}: ${hasSpec ? `${path}/spec.md` : `${path}/`}`)
            .join('\n')
        : `- (${labelsOf(language).noFeatures})`)
  }
]
