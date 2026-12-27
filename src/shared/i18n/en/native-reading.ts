/** Reading a running conversation (native-agent-sessions/53): display pause next to interrupt, batched announcements. */
export const nativeReading = {
  hold: 'Pause display',
  resume: 'Resume display',
  held: 'Display paused',
  contributions: (count: number) => (count === 1 ? 'New message' : `${count} new messages`)
}
