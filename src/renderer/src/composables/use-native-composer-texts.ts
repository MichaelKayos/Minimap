import { computed, type Ref } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { Draft } from '../stores/native-chat'
import { useWorkContextSessionsStore } from '../stores/work-context-sessions'
import { composerTexts } from '../sessions/native-composer'
import { useMessages } from './use-i18n'

/** Beschriftungen des Composers: Senden, Hinzufügen, Platzhalter und die Titel von Feld und Senden-Knopf. */
export function useNativeComposerTexts(sessionId: SessionId, draft: Draft, skills: Ref<boolean>) {
  const messages = useMessages()
  const contexts = useWorkContextSessionsStore()
  const t = computed(() => messages.value.nativeReferences)
  const labels = computed(() => messages.value.nativeMail)
  /** Senden, Hinzufügen und Platzhalter, je nach Plan-Modus und Skills. */
  const texts = computed(() => composerTexts({ planning: !!draft.planning, skills: skills.value }, messages.value))
  // Mit unverändertem Anhang bestätigt der erste Auftrag den Grundkontext (M15, Ticket 58); eine Mail zeigt die Vorschau.
  const sendLabel = computed(() => {
    if (draft.mail) return labels.value.preview
    return !draft.planning && contexts.attachedFor(sessionId)
      ? messages.value.workContextSessions.sendWithContext
      : texts.value.send
  })
  const sendTitle = computed(() => (draft.mail ? labels.value.review : sendLabel.value + ' · ' + t.value.keys))
  const inputTitle = computed(() => (draft.mail ? labels.value.review : t.value.keys))
  return { messages, t, labels, texts, sendLabel, sendTitle, inputTitle }
}
