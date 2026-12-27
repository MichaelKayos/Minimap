import type { WhiteboardTemplatesMessages } from '../de/whiteboard-templates'

/** Whiteboard templates: view, tile menu and dialogs (whiteboard-vorlagen/01). */
export const whiteboardTemplates: WhiteboardTemplatesMessages = {
  title: 'Templates',
  empty: 'No templates',
  saveMenu: 'Save as template …',
  saveTitle: 'Save as template',
  renameTitle: 'Rename template',
  name: 'Name',
  preview: 'Preview',
  save: 'Save',
  saving: 'Saving …',
  rename: 'Save',
  renaming: 'Saving …',
  cancel: 'Cancel',
  close: 'Close dialog',
  useMenu: 'Use …',
  openMenu: 'Open template',
  renameMenu: 'Rename …',
  removeMenu: 'Remove template …',
  actions: (name: string) => `Actions for “${name}”`,
  removeTitle: (name: string) => `Remove template “${name}”?`,
  remove: 'Remove',
  problem: {
    empty: 'Name missing',
    invalid: 'Not a valid file name',
    taken: 'Name already taken',
    gone: 'Template no longer exists',
    loop: 'Not possible'
  }
}
