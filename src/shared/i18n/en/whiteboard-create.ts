import type { WhiteboardCreateMessages } from '../de/whiteboard-create'

/** "New whiteboard": dialog and triggers (whiteboard-canvas/02). */
export const whiteboardCreate: WhiteboardCreateMessages = {
  open: 'New whiteboard',
  openMore: 'New whiteboard …',
  title: 'New whiteboard',
  name: 'Name',
  target: 'Location',
  group: 'Group',
  template: 'Template',
  blank: 'Empty whiteboard',
  placeholders: (count: number) => (count === 1 ? '1 placeholder' : `${count} placeholders`),
  create: 'Create',
  creating: 'Creating …',
  cancel: 'Cancel',
  close: 'Close dialog',
  withoutGroup: (name: string, reason: string) => `“${name}” without a group: ${reason}`,
  problem: {
    invalid: 'Not a valid file name',
    exists: 'Name already taken',
    changed: 'Template or references changed, preview reloaded'
  }
}
