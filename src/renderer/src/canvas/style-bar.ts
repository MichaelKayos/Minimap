/** Was die Stilleiste aus der Auswahl ableitet; rein, ohne Oberfläche. */
import type { CanvasEdge, CanvasNode } from '../../../shared/canvas/model'
import { edgeStyle, nodeStyle } from './style'

/** Die Farbvorgaben, die die Leiste anbietet. */
export const COLOR_PRESETS = ['1', '2', '3', '4', '5', '6'] as const

/** Der gemeinsame Wert der Auswahl, `undefined` bei verschiedenen oder ohne Auswahl. */
export function common<T, V>(items: readonly T[], read: (item: T) => V): V | undefined {
  const first = items[0]
  if (first === undefined) return undefined
  const value = read(first)
  return items.every((item) => read(item) === value) ? value : undefined
}

export interface NodeBarState {
  color: string | undefined
  shape: ReturnType<typeof nodeStyle>['shape'] | undefined
  border: ReturnType<typeof nodeStyle>['border'] | undefined
  align: ReturnType<typeof nodeStyle>['align'] | undefined
  /** Gruppen haben keine Form und keine Ausrichtung. */
  hasShape: boolean
  /** Die Gruppe, wenn genau eine gewählt ist (nur sie hat eine Beschriftung). */
  group: CanvasNode | undefined
}

export function nodeBarState(nodes: readonly CanvasNode[]): NodeBarState {
  const only = nodes[0]
  return {
    color: common(nodes, (n) => n.color ?? ''),
    shape: common(nodes, (n) => nodeStyle(n).shape),
    border: common(nodes, (n) => nodeStyle(n).border),
    align: common(nodes, (n) => nodeStyle(n).align),
    hasShape: nodes.every((n) => n.type !== 'group'),
    group: nodes.length === 1 && only?.type === 'group' ? only : undefined
  }
}

export interface EdgeBarState {
  color: string | undefined
  path: ReturnType<typeof edgeStyle>['path'] | undefined
  arrow: ReturnType<typeof edgeStyle>['arrow'] | undefined
  fromEnd: 'none' | 'arrow' | undefined
  toEnd: 'none' | 'arrow' | undefined
  pathfinding: ReturnType<typeof edgeStyle>['pathfinding'] | undefined
  label: string | undefined
}

export function edgeBarState(edges: readonly CanvasEdge[]): EdgeBarState {
  return {
    color: common(edges, (e) => e.color ?? ''),
    path: common(edges, (e) => edgeStyle(e).path),
    arrow: common(edges, (e) => edgeStyle(e).arrow),
    fromEnd: common(edges, (e) => edgeStyle(e).fromEnd),
    toEnd: common(edges, (e) => edgeStyle(e).toEnd),
    pathfinding: common(edges, (e) => edgeStyle(e).pathfinding),
    label: common(edges, (e) => e.label ?? '')
  }
}

/** Das Feld „Anfang“: Der Pfeil steht in der Datei, „keiner“ ist der Standard und wird nicht geschrieben. */
export function fromEndField(value: string): { fromEnd: 'arrow' | undefined } {
  return { fromEnd: value === 'arrow' ? 'arrow' : undefined }
}

/** Das Feld „Ende“: Umgekehrt ist der Pfeil der Standard, nur „keiner“ wird geschrieben. */
export function toEndField(value: string): { toEnd: 'none' | undefined } {
  return { toEnd: value === 'none' ? 'none' : undefined }
}

/** Eine Beschriftung aus dem Textfeld; leer heißt: entfernen. */
export function labelValue(text: string): string | undefined {
  return text || undefined
}
