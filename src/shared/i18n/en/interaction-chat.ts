import type { InteractionChatMessages } from '../de/interaction-chat'

export const interactionChat: InteractionChatMessages = {
  kind: { guided: 'Guided steps', decision: 'Decision', quiz: 'Quiz', report: 'Report' },
  open: 'Open large view',
  ask: 'Follow-up question',
  own: 'Own answer',
  request: 'Show interactively …',
  chosen: 'Chosen',
  newer: (version) => `New version ${version}`,
  inLarge: 'In large view',
  backToSession: 'Back to session',
  refusal: {
    missing: 'No longer available',
    'other-session': 'Other session',
    observing: 'Read only',
    disconnected: 'Disconnected',
    final: 'Completed',
    stale: 'New version',
    running: 'Task running',
    ended: 'Ended'
  },
  askText: (fields, text) =>
    `Follow-up on “${fields.name}” (interaction ${fields.id}, version ${fields.version})` +
    (fields.question ? `\nQuestion: ${fields.question}` : '') +
    (fields.place ? `\nLocation: ${fields.place}` : '') +
    `\n\n${text}`,
  requestText: (fields) =>
    `Please show “${fields.name}” (interaction ${fields.id}, version ${fields.version}) interactively in the conversation.`,
  requestLatest: 'Please show your last answer interactively in the conversation.',
  latestAnswer: 'Last answer'
}
