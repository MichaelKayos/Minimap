/** Was eine Taste am Whiteboard tut (app-whiteboards/02). Beim Schreiben gilt nur Speichern. */
import { TOOLS, type Tool } from './tools'

export type WhiteboardAction = { kind: 'close' | 'undo' | 'save' | 'note' } | { kind: 'tool'; tool: Tool }

type KeyInput = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>

const COMMANDS: Partial<Record<string, WhiteboardAction>> = { Z: { kind: 'undo' }, S: { kind: 'save' } }

export function whiteboardKey(input: KeyInput): WhiteboardAction | undefined {
  if (input.altKey) return undefined
  const key = input.key.toUpperCase()
  if (input.ctrlKey || input.metaKey) return input.shiftKey ? undefined : COMMANDS[key]
  if (key === 'ESCAPE') return { kind: 'close' }
  if (key === 'N') return { kind: 'note' }
  const picked = TOOLS.find((tool) => tool.key === key)
  return picked && { kind: 'tool', tool: picked.id }
}
