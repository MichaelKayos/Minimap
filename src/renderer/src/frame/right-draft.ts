/**
 * Der Schalter der rechten Seitenleiste mit vorhandenem Entwurf (M15, D53; Clickdummy
 * `panelToggle`): Ist die Leiste zu und liegt dort ein Entwurf, zeigt der Schalter das Wort
 * „Entwurf“ und nennt es in seinem zugänglichen Namen. Reine Logik ohne Vue.
 */

/** Was in der rechten Leiste ein Entwurf sein kann: Chat der Session, Rückmeldung im Studio. */
interface RightDrafts {
  /** Der Entwurf der Session in der Leiste, wenn sie einen Chat hat. */
  chat?: { text: string; quote: string; attachments: readonly unknown[] } | undefined
  /** Der Text der Rückmeldung, solange das Studio seine Rückmeldungen in der Leiste zeigt. */
  studio?: string | undefined
}

/** Ob die Leiste einen Entwurf hält, der nicht verloren gehen darf. */
export function hasRightDraft({ chat, studio }: RightDrafts): boolean {
  const chatDraft = !!chat && (!!chat.text.trim() || !!chat.quote.trim() || chat.attachments.length > 0)
  return chatDraft || !!studio?.trim()
}

interface ToggleTexts {
  rightLabel: string
  rightLabelDraft: string
  rightDraft: string
}

/** Name und sichtbares Wort des Schalters; das Wort nur bei geschlossener Leiste mit Entwurf. */
export function rightToggle(expanded: boolean, draft: boolean, texts: ToggleTexts) {
  const marked = !expanded && draft
  return { label: marked ? texts.rightLabelDraft : texts.rightLabel, word: marked ? texts.rightDraft : undefined }
}
