/** Markers, live transfer and communication bar in the app frame (agent-driven-interactions/18), English. */
import type { InteractionFeedbackMessages } from '../de/interaction-feedback'

export const interactionFeedback: InteractionFeedbackMessages = {
  markers: 'Markers',
  mark: 'Mark',
  markHeading: (version) => `Feedback on version ${version}`,
  place: 'Area',
  wholePage: 'Whole page',
  onPage: 'Spot on the page',
  point: (x, y) => `Spot ${x}, ${y}`,
  pickPoint: 'Pick a spot',
  comment: 'What should change?',
  send: 'Send feedback',
  cancel: 'Cancel',
  close: 'Close',
  version: (version) => `Version ${version}`,
  orphaned: (count) => `Without target · ${count}`,
  orphanedWord: 'Without target',
  sent: 'Sent',
  ask: 'Follow-up question',
  frozenFailed: 'Page not frozen',
  pageImage: 'Image of the page',
  live: 'Live',
  liveHeading: 'Live transfer',
  liveOn: (count) => (count === 1 ? 'Live · 1 field' : `Live · ${count} fields`),
  liveFields: 'Fields',
  liveRecipient: (name) => `To ${name}`,
  liveRelease: 'Release',
  liveStop: 'Stop',
  bar: 'Message to the session',
  barSend: 'Send follow-up',
  barRevise: 'Request revision',
  barSent: 'Sent',
  barFailed: 'Not sent',
  barPlace: (place) => `About · ${place}`,
  barClearPlace: 'Remove reference',
  barReason: { terminal: 'Terminal session', closed: 'Chat not open', unknown: 'Unknown session' },
  reviseText: (fields, markers, text) =>
    `Please revise “${fields.name}” (interaction ${fields.id}) starting from version ${fields.version}: ` +
    `update_interaction with baseVersion ${fields.version}.` +
    (markers ? ` Markers on this version: ${markers} (get_response).` : '') +
    (text ? `\n\n${text}` : '')
}
