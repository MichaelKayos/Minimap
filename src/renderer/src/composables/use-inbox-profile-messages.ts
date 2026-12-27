import { computed } from 'vue'
import type { Language } from '../../../shared/i18n'
import { inboxProfile as de } from '../../../shared/i18n/de/inboxProfile'
import { inboxProfile as en } from '../../../shared/i18n/en/inboxProfile'
import type { InboxProfileTexts } from '../agent-inbox/profiles'
import { currentLanguage, m } from './use-i18n'

/** Der Einstieg kennt nur, was seine Teile zeigen. Die Texte der Profile laden Seite und Einstellungen der Inbox mit. */
const catalog: Record<Language, InboxProfileTexts> = { de, en }
const messages = computed(() => ({ ...m(), inboxProfile: catalog[currentLanguage()] }))

export function useInboxProfileMessages() {
  return messages
}
