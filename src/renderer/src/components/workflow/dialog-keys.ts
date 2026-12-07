/**
 * Die Tastatur der Workflow-Dialoge, wie in „Neue Session“: Strg/Cmd+Enter
 * bestätigt aus jedem Feld, Enter allein bestätigt nie. In einem Textfeld
 * würde der Browser sonst das Formular abschicken; in einem mehrzeiligen
 * Feld bleibt Enter ein Zeilenumbruch.
 */
export type DialogKey = 'submit' | 'swallow' | 'block' | 'pass'

interface KeyTarget {
  tagName?: string
  type?: string
}

export interface DialogKeyEvent {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  repeat: boolean
  isComposing: boolean
  target: KeyTarget | null
}

/**
 * `submit`: bestätigen. `swallow`: Kürzel erkannt, aber jetzt nicht (wiederholt,
 * bei der Eingabe von Schriftzeichen oder während geschrieben wird).
 * `block`: Enter allein in einem Feld, das sonst abschickte. `pass`: nichts tun.
 */
export function dialogKey(event: DialogKeyEvent, modifier: 'ctrlKey' | 'metaKey', busy = false): DialogKey {
  if (event.key !== 'Enter') return 'pass'
  if (event[modifier]) return event.repeat || event.isComposing || busy ? 'swallow' : 'submit'
  return submitsOnEnter(event.target) ? 'block' : 'pass'
}

function submitsOnEnter(target: KeyTarget | null): boolean {
  const tag = target?.tagName?.toUpperCase()
  if (tag === 'SELECT') return true
  return tag === 'INPUT' && !['button', 'submit', 'reset'].includes(target?.type ?? 'text')
}
