/** Die Anordnung einer C4-Sicht, dieselbe für Bilder, Export und den Baustein `architecture` der App. */
import type { C4Model } from '../../../interactions/c4/model'
import type { C4ResolvedView } from '../../../interactions/c4/resolve'
import type { DiagramWords } from '../../diagram-type'
import type { Scene } from '../../scene'
import { contextScene } from './context-scene'
import { sequenceScene } from './sequence-scene'
import { tierScene } from './tier-scene'

export function c4Scene(model: C4Model, shown: C4ResolvedView, words: DiagramWords): Scene {
  if (shown.view.kind === 'dynamic') return sequenceScene(shown, words)
  // Eine Verbindung auf sich selbst hat im Systemkontext keine Bahn; das andere Layout zeichnet sie.
  const straight = shown.links.every(({ relation }) => relation.from !== relation.to)
  if (shown.view.kind === 'context' && shown.scope && straight) return contextScene(shown, shown.scope, words)
  return tierScene(model, shown, words)
}
