/** Der Text einer Antwort aus dem Katalog, in der Sprache der App beim Versand (agents-actors-and-personas/71). */
import type { ChatWorld, PlannedEffect } from '../../shared/agents/world'
import { messages } from '../../shared/i18n/current'

export function replyText(
  chat: ChatWorld | undefined,
  effect: Extract<PlannedEffect, { kind: 'write-reply' }>
): string {
  const { replies, faults } = messages().agentMessages.shipped
  const thought = chat?.thoughts.find(({ effectId }) => effectId === effect.thought)
  switch (effect.template) {
    case 'view-and-offer':
      return replies.viewAndOffer(effect.view ?? '')
    case 'offer':
      return replies.offer
    case 'answer':
      return thought?.answer ?? ''
    case 'thought-failed':
      return replies.thoughtFailed(faults[thought?.fault ?? 'unclear'])
  }
}
