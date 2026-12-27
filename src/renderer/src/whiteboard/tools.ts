/** Die Werkzeuge des Whiteboards mit ihrer Taste, in der Reihenfolge der Leiste (app-whiteboards/02). */
import type { QuickTool } from '../../../shared/whiteboard/board'

export type Tool = QuickTool | 'laser'

export const TOOLS: readonly { readonly id: Tool; readonly key: string }[] = [
  { id: 'laser', key: 'L' },
  { id: 'pen', key: 'P' },
  { id: 'arrow', key: 'A' }
]
