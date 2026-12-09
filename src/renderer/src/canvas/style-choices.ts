/**
 * Die Auswahlfelder der Stil-Leiste: was sie zeigen und was eine Wahl meldet. Rein, ohne Oberfläche;
 * `CanvasStyleBar.vue` zeichnet sie und gibt die Meldungen als Ereignisse weiter.
 */
import type { Patch } from '../../../shared/canvas/edit'
import {
  ARROWS,
  BORDERS,
  PATHFINDING,
  PATHS,
  SHAPES,
  TEXT_ALIGNS,
  type CanvasEdge,
  type CanvasNode
} from '../../../shared/canvas/model'
import type { Messages } from '../../../shared/i18n'
import { edgeBarState, fromEndField, nodeBarState, toEndField } from './style-bar'

type EditTexts = Messages['files']['canvas']['edit']

/** Was eine Wahl an der Auswahl ändert: einen Stil-Wert oder Felder der Kanten. */
export type StyleChange =
  | { kind: 'nodeStyle' | 'edgeStyle'; key: string; value: string }
  | { kind: 'edgeFields'; fields: Patch<CanvasEdge> }

export interface StyleChoice {
  /** Eindeutig in der Leiste. */
  id: string
  label: string
  /** Der gemeinsame Wert der Auswahl; `undefined` bei verschiedenen, dann ist nichts gewählt. */
  value: string | undefined
  options: { value: string; label: string }[]
  change: (picked: string) => StyleChange
}

function options<V extends string>(
  values: readonly V[],
  labels: Record<V, string>
): { value: string; label: string }[] {
  return values.map((value) => ({ value, label: labels[value] }))
}

/** Ein Feld, das einen Stil-Wert setzt. */
function styleChoice<V extends string>(
  kind: 'nodeStyle' | 'edgeStyle',
  key: string,
  label: string,
  value: V | undefined,
  values: readonly V[],
  labels: Record<V, string>
): StyleChoice {
  return { id: key, label, value, options: options(values, labels), change: (picked) => ({ kind, key, value: picked }) }
}

/** Form, Rahmen und Ausrichtung; Gruppen haben keine Form und keine Ausrichtung. */
export function nodeChoices(nodes: CanvasNode[], texts: EditTexts): StyleChoice[] {
  const state = nodeBarState(nodes)
  const shape = styleChoice('nodeStyle', 'shape', texts.shape, state.shape, SHAPES, texts.shapes)
  const border = styleChoice('nodeStyle', 'border', texts.border, state.border, BORDERS, texts.borders)
  const align = styleChoice('nodeStyle', 'textAlign', texts.align, state.align, TEXT_ALIGNS, texts.aligns)
  return state.hasShape ? [shape, border, align] : [border]
}

/** Linie, Spitze, die beiden Enden und die Wegfindung. */
export function edgeChoices(edges: CanvasEdge[], texts: EditTexts): StyleChoice[] {
  const state = edgeBarState(edges)
  const ends = options(['none', 'arrow'] as const, texts.ends)
  return [
    styleChoice('edgeStyle', 'path', texts.path, state.path, PATHS, texts.paths),
    styleChoice('edgeStyle', 'arrow', texts.arrow, state.arrow, ARROWS, texts.arrows),
    {
      id: 'fromEnd',
      label: texts.fromEnd,
      value: state.fromEnd,
      options: ends,
      change: (picked) => ({ kind: 'edgeFields', fields: fromEndField(picked) })
    },
    {
      id: 'toEnd',
      label: texts.toEnd,
      value: state.toEnd,
      options: ends,
      change: (picked) => ({ kind: 'edgeFields', fields: toEndField(picked) })
    },
    styleChoice('edgeStyle', 'pathfindingMethod', texts.pathfinding, state.pathfinding, PATHFINDING, texts.pathfindings)
  ]
}

/** Das Textfeld für den Namen: nur bei genau einer Gruppe in der Auswahl. */
export function groupNameField(nodes: CanvasNode[], texts: EditTexts): { label: string; value: string } | undefined {
  const group = nodeBarState(nodes).group
  return group ? { label: texts.groupLabel, value: group.label ?? '' } : undefined
}

/** Das Textfeld für die Beschriftung der Kanten; bei verschiedenen Beschriftungen leer. */
export function edgeLabelField(edges: CanvasEdge[], texts: EditTexts): { label: string; value: string } {
  return { label: texts.edgeLabel, value: edgeBarState(edges).label ?? '' }
}
