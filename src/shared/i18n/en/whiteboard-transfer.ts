import type { WhiteboardTransferMessages } from '../de/whiteboard-transfer'

/** Copying and moving whiteboards between Project and Personal (whiteboards/07). */
export const whiteboardTransfer: WhiteboardTransferMessages = {
  copyMenu: (scope: string) => `Copy to “${scope}” …`,
  moveMenu: (scope: string) => `Move to “${scope}” …`,
  copyTitle: 'Copy whiteboard',
  moveTitle: 'Move whiteboard',
  route: (from: string, to: string) => `${from} → ${to}`,
  name: 'Name',
  group: 'Group',
  preview: 'Preview in target',
  checking: 'Checking …',
  replaced: (count: number) => (count === 1 ? '1 reference becomes neutral' : `${count} references become neutral`),
  kinds: { file: 'File', link: 'Link', session: 'Session' },
  removal: (name: string, scope: string) => `“${name}” will be removed from “${scope}”.`,
  copy: 'Copy',
  move: 'Move',
  copying: 'Copying …',
  moving: 'Moving …',
  cancel: 'Cancel',
  close: 'Close dialog',
  removeFailed: (name: string, scope: string) => `“${name}” could not be removed from “${scope}”.`,
  problem: {
    invalid: 'Not a valid file name',
    exists: 'Name already taken in target',
    gone: 'Group no longer exists',
    changed: 'Board changed in the meantime, preview reloaded',
    unsaved: 'Unsaved changes on the board'
  }
}
