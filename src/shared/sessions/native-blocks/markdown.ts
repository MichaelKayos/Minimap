import { blockText, defineBlock } from './envelope'

/** Text mit Markdown. Links und Bilder bleiben in der Anzeige inaktiv. */
export const markdownBlock = defineBlock('markdown', { text: blockText(100000) })
