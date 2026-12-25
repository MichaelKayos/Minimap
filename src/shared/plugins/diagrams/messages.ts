/** Die Texte der Erweiterung `diagrams`, getrennt von ihren Daten (performance/10, `../messages.ts`). */
import { diagramStory as storyDe } from '../../i18n/de/diagram-story'
import { diagramView as de } from '../../i18n/de/diagram-view'
import { diagramStory as storyEn } from '../../i18n/en/diagram-story'
import { diagramView as en } from '../../i18n/en/diagram-view'
import { pluginMessages } from '../define'

export const diagramsMessages = pluginMessages({
  de: { diagramView: de, diagramStory: storyDe },
  en: { diagramView: en, diagramStory: storyEn }
})
