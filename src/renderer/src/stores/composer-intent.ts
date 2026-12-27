import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import type { ComposerIntent } from '../sessions/composer-intent'

/** Eine offene Absicht mit ihrem eigenen Feld; der Nachrichtenentwurf der Session bleibt unberührt. */
interface OpenIntent {
  intent: ComposerIntent
  text: string
  /** Das Wort, warum die letzte Aktion nicht ging; fehlt ohne. */
  problem?: string | undefined
}

/**
 * Je Session höchstens eine Absicht im Composer (native-agent-sessions/47): eigene Antwort, Rückfrage oder Bitte um
 * Darstellung. Sie überdauert einen Wechsel der Ansicht, nicht aber einen Neustart: Ihr Text gehört nicht zum
 * gespeicherten Nachrichtenentwurf, eine eigene Antwort steht erst nach „Übernehmen“ im lokalen Entwurf.
 */
export const useComposerIntentStore = defineStore('composer-intent', () => {
  const open = shallowRef<Record<string, OpenIntent>>({})
  /** Der Text je Session und Absicht (`key`): Eine zweite Absicht verwirft den Text der ersten nicht. */
  const texts = shallowRef<Record<string, string>>({})
  const textKey = (sessionId: string, intent: ComposerIntent) => `${sessionId}\n${intent.key}`

  function begin(sessionId: string, intent: ComposerIntent): void {
    const text = texts.value[textKey(sessionId, intent)] ?? intent.text ?? ''
    open.value = { ...open.value, [sessionId]: { intent, text } }
  }

  function update(sessionId: string, parts: Partial<Omit<OpenIntent, 'intent'>>): void {
    const current = open.value[sessionId]
    if (!current) return
    open.value = { ...open.value, [sessionId]: { ...current, ...parts } }
    if (parts.text !== undefined) texts.value = { ...texts.value, [textKey(sessionId, current.intent)]: parts.text }
  }

  /** Schließt die Absicht; ihr Text bleibt für das nächste Öffnen derselben Absicht. */
  function end(sessionId: string): void {
    const { [sessionId]: _old, ...rest } = open.value
    open.value = rest
  }

  /** Die Absicht ist erledigt (gesendet oder übernommen): Auch ihr Text geht. */
  function finish(sessionId: string): void {
    const current = open.value[sessionId]
    if (current) {
      const { [textKey(sessionId, current.intent)]: _done, ...rest } = texts.value
      texts.value = rest
    }
    end(sessionId)
  }

  return { open, begin, update, end, finish }
})
