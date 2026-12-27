/**
 * Die Gäste des Kerns (erweiterungen/30): die Chat-Vorschau der nativen Sessions und die Browser-Tabs, auf die das
 * Studio sich anmeldet (design-studio/09). Einstieg für Zusammenbau und Route.
 */
export { createGuestTabs, type GuestTabs } from './guest-tabs'
export { createSourceResolver } from './sources'
export { createChatPreview, type ChatPreview } from './chat-preview'

export { previewGuests, type GuestParts, type PreviewGuests } from './preview-guests'
