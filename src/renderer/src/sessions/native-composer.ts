import type { Messages } from '../../../shared/i18n'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { NativeDraft } from '../../../shared/contract/native'
import type { OptionsState } from './native-options'

/**
 * Bietet der Anbieter dieser Session den Server `minimap-interactions` an (agent-driven-interactions/41)? Nur dann
 * steht „Interaktiv darstellen …“ im Plus-Menü; ohne die Fähigkeit wäre die Bitte an den Agenten wirkungslos.
 */
export function offersInteractions(capabilities: NativeCapabilities | undefined): boolean {
  const support = capabilities?.features.interactions
  return support === 'confirmed' || support === 'unconfirmed'
}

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
 * Ob eine Taste zum Zusammensetzen gehört (IME). Manche Eingabemethoden melden das Bestätigen mit Enter schon ohne
 * `isComposing`, nur mit `keyCode` 229 (Safari, Electron).
 */
export function composing(event: { isComposing: boolean; keyCode?: number }): boolean {
  return event.isComposing || event.keyCode === 229
}

/**
 * Was eine Taste im Feld tut: Beim Zusammensetzen (IME, `isComposing` oder `keyCode` 229) nichts; ist die Auswahl
 * nach `@` offen, gehört die Taste ihr (`picker`). Sonst sendet Enter ohne
 * Umschalt, wenn gesendet werden darf (`send`); darf es nicht, bleibt die Zeile,
 * ohne Umbruch (`hold`). Jede andere Taste und Umschalt+Enter: `none`.
 */
export function composerKey(
  event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'isComposing'> & { keyCode?: number },
  picking: boolean,
  canSend: boolean
): 'none' | 'picker' | 'send' | 'hold' {
  if (composing(event)) return 'none'
  if (picking) return 'picker'
  if (event.key !== 'Enter' || event.shiftKey) return 'none'
  return canSend ? 'send' : 'hold'
}

/**
 * Was die Einstellungen der Eingabe (`NativeOptions.vue`) zeigen: den Stand der Session oder, im Entwurf einer neuen
 * Session, ihren Anbieter. Ohne Optionen, ohne Fähigkeiten oder mit einer Mail im Entwurf: keine.
 */
export function composerSettings(
  snapshot: NativeSnapshot | undefined,
  draftProvider: NativeSnapshot['providerId'] | undefined,
  options: NativeDraft['options'] | undefined,
  capabilities: NativeCapabilities | undefined,
  mail: boolean
): { snapshot: OptionsState; capabilities: NativeCapabilities; modelValue: NativeDraft['options'] } | undefined {
  const state: OptionsState | undefined = snapshot ?? (draftProvider && { phase: 'draft', providerId: draftProvider })
  if (state && options && capabilities && !mail) return { snapshot: state, capabilities, modelValue: options }
  return undefined
}
