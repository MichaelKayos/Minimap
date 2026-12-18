import type { Messages } from '../../../shared/i18n'

/**
 * Die Beschriftungen der Eingabe einer nativen Session (aus NativeComposer.vue gezogen,
 * infrastructure/27): im Plan-Modus „Plan erstellen“ und sein Platzhalter; kann der Anbieter Skills,
 * nennt „Hinzufügen“ Dateien und Skills, sonst nur Dateien mit ihrem Zeichen `@`.
 */
export function composerTexts(state: { planning: boolean; skills: boolean }, words: Messages) {
  const references = words.nativeReferences
  const placeholder = state.skills ? words.nativeChat.withSkills : words.nativeChat.placeholder
  return {
    send: state.planning ? words.nativePlan.create : words.nativeChat.send,
    add: state.skills ? references.addBoth : references.add,
    addTitle: state.skills ? references.addBoth : references.files + ' (@)',
    placeholder: state.planning ? words.nativePlan.mode : placeholder
  }
}

/**
 * Was eine Taste im Feld tut: Beim Zusammensetzen (IME) nichts; ist die Auswahl
 * nach `@` offen, gehört die Taste ihr (`picker`). Sonst sendet Enter ohne
 * Umschalt, wenn gesendet werden darf (`send`); darf es nicht, bleibt die Zeile,
 * ohne Umbruch (`hold`). Jede andere Taste und Umschalt+Enter: `none`.
 */
export function composerKey(
  event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'isComposing'>,
  picking: boolean,
  canSend: boolean
): 'none' | 'picker' | 'send' | 'hold' {
  if (event.isComposing) return 'none'
  if (picking) return 'picker'
  if (event.key !== 'Enter' || event.shiftKey) return 'none'
  return canSend ? 'send' : 'hold'
}
