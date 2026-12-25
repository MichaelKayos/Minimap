/**
 * Welche Taste eine Frage beantwortet, solange der Fokus in ihrer Nachricht steht (agent-inbox/57): 1 bis 9 wählt eine
 * Option, Enter sendet, im Textfeld Strg/Cmd+Enter. Nicht in Dialogen und Menüs, nicht beim Zusammensetzen eines
 * Zeichens. Alles andere bleibt den Kürzeln der übrigen Bereiche.
 */
type QuestionKey = { kind: 'choose'; index: number } | { kind: 'send' }

const typing = 'textarea,select,[contenteditable=true],input:not([type=radio])'

export function questionKey(event: KeyboardEvent, count: number): QuestionKey | undefined {
  if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey) return
  const target = event.target
  if (!(target instanceof HTMLElement) || target.closest('dialog,[role=menu],[popover]')) return
  if (event.key === 'Enter') return sends(event, target) ? { kind: 'send' } : undefined
  if (event.ctrlKey || event.metaKey || target.closest(typing)) return
  const index = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : count
  return index < count ? { kind: 'choose', index } : undefined
}

function sends(event: KeyboardEvent, target: HTMLElement): boolean {
  if (event.shiftKey) return false
  // Mit Strg oder Cmd auch aus dem Textfeld; ohne löst Enter dort eine Zeile und auf einem Knopf ihn selbst aus.
  if (event.ctrlKey || event.metaKey) return true
  return !target.closest(`${typing},button,a,summary`)
}
