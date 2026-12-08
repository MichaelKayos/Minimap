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
import { edgeStyle, nodeStyle } from './style'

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

/** Der gemeinsame Wert der Auswahl, `undefined` bei verschiedenen. */
export function common<T, V>(items: T[], read: (item: T) => V): V | undefined {
  const first = items[0]
  if (first === undefined) return undefined
  const value = read(first)
  return items.every((item) => read(item) === value) ? value : undefined
}

function options<V extends string>(values: readonly V[], labels: Record<V, string>): { value: string; label: string }[] {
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
  const hasShape = nodes.every((n) => n.type !== 'group')
  const shape = styleChoice('nodeStyle', 'shape', texts.shape, common(nodes, (n) => nodeStyle(n).shape), SHAPES, texts.shapes)
  const border = styleChoice('nodeStyle', 'border', texts.border, common(nodes, (n) => nodeStyle(n).border), BORDERS, texts.borders)
  const align = styleChoice('nodeStyle', 'textAlign', texts.align, common(nodes, (n) => nodeStyle(n).align), TEXT_ALIGNS, texts.aligns)
  return hasShape ? [shape, border, align] : [border]
}

/** Linie, Spitze, die beiden Enden und die Wegfindung. */
export function edgeChoices(edges: CanvasEdge[], texts: EditTexts): StyleChoice[] {
  const read = <V>(field: (style: ReturnType<typeof edgeStyle>) => V): V | undefined => common(edges, (e) => field(edgeStyle(e)))
  const ends = options(['none', 'arrow'] as const, texts.ends)
  return [
    styleChoice('edgeStyle', 'path', texts.path, read((s) => s.path), PATHS, texts.paths),
    styleChoice('edgeStyle', 'arrow', texts.arrow, read((s) => s.arrow), ARROWS, texts.arrows),
    {
      id: 'fromEnd',
      label: texts.fromEnd,
      value: read((s) => s.fromEnd),
      options: ends,
      change: (picked) => ({ kind: 'edgeFields', fields: { fromEnd: picked === 'arrow' ? 'arrow' : undefined } })
    },
    {
      id: 'toEnd',
      label: texts.toEnd,
      value: read((s) => s.toEnd),
      options: ends,
      change: (picked) => ({ kind: 'edgeFields', fields: { toEnd: picked === 'none' ? 'none' : undefined } })
    },
    styleChoice('edgeStyle', 'pathfindingMethod', texts.pathfinding, read((s) => s.pathfinding), PATHFINDING, texts.pathfindings)
  ]
}
