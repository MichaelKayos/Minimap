import type { NativeIntentMessages } from '../de/native-intent'

export const nativeIntent: NativeIntentMessages = {
  kind: { own: 'Own answer', ask: 'Follow-up question', request: 'Show interactively' },
  toMessage: 'Back to message',
  act: { own: 'Apply', ask: 'Send follow-up', request: 'Send request' },
  placeholder: { own: 'Enter your own answer', ask: 'What do you want to clarify?' },
  localOnly: 'Draft only',
  released: 'Will be sent',
  failed: 'Not sent',
  heading: (kind, subject) => `${kind} · ${subject}`
}
