export const reviewHandoff = {
  native: 'Codex',
  terminal: 'Terminal',
  newNative: 'New Codex chat in the project folder',
  prepare: 'Open draft in chat',
  nativeHint: 'Edit this draft in the Codex chat. Send it there when ready.',
  hasDraft: '(draft present)',
  occupied: 'This chat already contains a draft. Choose another destination.',
  discard: 'Discard request and text',
  recheck: 'Check again',
  draft: {
    restored: 'Draft restored. Check the source and chat before sending.',
    sent: 'Request already accepted. You can still copy the text.',
    ready: 'Draft from document',
    pending: 'Checking request',
    outdated: 'The document, feedback or chat has changed. Prepare the request again.',
    unclear: 'Delivery unclear. Check the conversation before preparing another request.'
  },
  target: 'Destination for this request',
  choose: 'Select a session',
  new: 'New terminal session in the project folder',
  insertHint:
    'Only open, idle sessions whose input Minimap recognizes (currently Claude Code). Send the pasted request yourself in the terminal.',
  startHint:
    'Starting the session sends the visible request as its first message. Permissions require manual approval.',
  insert: 'Paste into terminal',
  start: 'Start new session and send request',
  copy: 'Copy request',
  copied: 'Request copied. Nothing was sent.',
  failed: 'Could not prepare the request.',
  blocked: 'Session unavailable. Check your destination.',
  notEmpty:
    "Nothing pasted: the session's input is not empty, or the terminal is showing something else. Clear the input or go back to the session, then paste again.",
  outdated: 'Feedback is outdated or could not be verified. Review the selection again.',
  pasted: 'Question pasted. Send it yourself in the terminal.',
  inserted: 'Request pasted and still unsent. Save this version for comparison?',
  remember: 'Confirm handoff and save version',
  saved: 'Handoff version saved. Send the request yourself in the terminal.',
  unsaved: 'Request handed off. Could not save the comparison version.',
  unsafe: 'The request is too long or contains control characters. Review it before handing it off.',
  ask: 'Ask an agent',
  question: 'Question about this passage',
  close: 'Close'
}
