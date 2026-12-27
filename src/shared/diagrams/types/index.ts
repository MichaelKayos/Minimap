/** Die Liste der Diagrammtypen. Ein neuer Typ kommt hier dazu, sonst nirgends. */
import type { DiagramType } from '../diagram-type'
import { c4Diagram } from './c4'
import { mermaidDiagram } from './mermaid'

export const DIAGRAM_TYPES: readonly DiagramType[] = [c4Diagram, mermaidDiagram]
