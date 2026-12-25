/** Die Wörter der Bilder und der Story-Seite je Sprache, einzeln importiert, damit das Kommando nicht den ganzen Katalog trägt. */
import { diagramStory as storyDe } from '../i18n/de/diagram-story'
import { interactionArchitecture as pictureDe } from '../i18n/de/interaction-architecture'
import { diagramStory as storyEn } from '../i18n/en/diagram-story'
import { interactionArchitecture as pictureEn } from '../i18n/en/interaction-architecture'

export const DIAGRAM_WORDS = {
  de: { picture: pictureDe, story: storyDe },
  en: { picture: pictureEn, story: storyEn }
}

/** Die Wörter der Story, auch für die Ansicht der Kern-Erweiterung `diagrams`. */
export type StoryWords = typeof storyDe
