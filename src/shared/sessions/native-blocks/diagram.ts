import * as v from 'valibot'
import { blockText, defineBlock } from './envelope'

/** Ein Diagramm aus Text. Ohne Darstellung bleibt der Quelltext mit dem Grund stehen. */
export const diagramBlock = defineBlock('diagram', {
  syntax: v.literal('mermaid'),
  source: blockText(50000)
})
