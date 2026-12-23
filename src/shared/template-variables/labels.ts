/** Wörter in Werten der Variablen. Text der Datei, nicht der Oberfläche: Sie gehen mit der Vorlage an den Agenten. */
import type { Language } from '../i18n'

const labels: Record<
  Language,
  { references: string; featureDocs: string; description: string; epicDescription: string; noFeatures: string }
> = {
  de: {
    references: 'Dateireferenzen:',
    featureDocs: 'die Dokumentation zum Feature',
    description: 'Bisherige Beschreibung:',
    epicDescription: 'Beschreibung:',
    noFeatures: 'noch keine Features'
  },
  en: {
    references: 'File references:',
    featureDocs: 'the feature documentation',
    description: 'Description so far:',
    epicDescription: 'Description:',
    noFeatures: 'no features yet'
  }
}

export const labelsOf = (language: Language | undefined) => labels[language ?? 'de']
