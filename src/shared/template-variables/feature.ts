/**
 * Die Variablen eines Features: neues Feature, Board des Features und, für Titel und Beschreibung, Epic.
 * `name` bleibt ein eigener Eintrag, kein Alias: Er heißt im Feature dessen Titel, im Epic dessen Titel,
 * und als Alias von `feature` und `epic-titel` zugleich gehörte ein Name zwei Variablen (cli-aufrufe/36).
 */
import { labelsOf } from './labels'
import type { TemplateVariable } from './types'

export const featureVariables: readonly TemplateVariable[] = [
  {
    id: 'spec',
    names: { de: 'spezifikation', en: 'spec' },
    description: 'spec',
    context: 'feature',
    uses: [{ use: 'ticket-session' }, { use: 'feature-session' }, { use: 'board-session' }],
    // Ein neues Feature bekommt seine `spec.md` erst; sonst ohne sie die Dokumentation des Features als Wort.
    resolve: ({ newFeature, feature, language }) =>
      newFeature
        ? `${newFeature.path}/spec.md`
        : feature?.hasSpec
          ? `${feature.path}/spec.md`
          : labelsOf(language).featureDocs
  },
  {
    id: 'name',
    names: { de: 'name', en: 'name' },
    description: 'name',
    context: 'feature',
    uses: [{ use: 'feature-session' }, { use: 'board-session' }, { use: 'epic-session' }],
    // Im Feature dessen Titel, im Epic der Titel des Epics.
    resolve: ({ newFeature, epic, feature }) => newFeature?.title ?? epic?.title ?? feature?.title
  },
  {
    id: 'folder',
    names: { de: 'ordner', en: 'folder' },
    description: 'folder',
    context: 'feature',
    uses: [
      { use: 'feature-session', required: true },
      { use: 'board-session', required: true }
    ],
    resolve: ({ newFeature, feature }) => newFeature?.path ?? feature?.path
  },
  {
    id: 'feature',
    names: { de: 'feature', en: 'feature' },
    description: 'feature',
    context: 'feature',
    uses: [{ use: 'ticket-session' }, { use: 'feature-session' }, { use: 'board-session' }],
    resolve: ({ newFeature, feature }) => newFeature?.title ?? feature?.title
  },
  {
    id: 'feature-folder',
    names: { de: 'feature-ordner', en: 'feature-folder' },
    description: 'featureFolder',
    context: 'feature',
    uses: [{ use: 'ticket-session' }, { use: 'feature-session' }, { use: 'board-session' }],
    resolve: ({ newFeature, feature }) => newFeature?.path ?? feature?.path
  },
  {
    id: 'description',
    names: { de: 'beschreibung', en: 'description' },
    description: 'description',
    context: 'feature',
    uses: [{ use: 'feature-session' }, { use: 'epic-session' }],
    // Mit Wort davor und Leerzeile danach; leer ohne Beschreibung.
    resolve: ({ newFeature, epic, language }) => {
      const words = labelsOf(language)
      const [label, text] = newFeature
        ? [words.description, newFeature.description]
        : epic
          ? [words.epicDescription, epic.description]
          : []
      if (text === undefined) return undefined
      return text.trim() ? `${label} ${text.trim()}\n\n` : ''
    }
  }
]
