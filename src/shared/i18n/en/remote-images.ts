/** Anhänge einer Nachricht auf der Handyseite (Teil von `remote.ts`). */
export const remoteImages = {
  add: 'Add',
  paste: 'Paste',
  pick: 'Photo',
  file: 'File',
  removeFile: (name: string): string => `Remove ${name}`,
  count: (count: number): string => (count === 1 ? '1 attachment' : `${count} attachments`),
  one: (at: number): string => `Image ${at}`,
  remove: (at: number): string => `Remove image ${at}`,
  attached: (count: number): string => (count === 1 ? '1 image' : `${count} images`),
  ask: 'What should happen with it?',
  reading: 'Preparing attachment',
  waits: 'Sending works after the current run.',
  full: '5 of 5 attachments',
  problem: {
    limit: '5 attachments at most.',
    model: 'This model does not read images.',
    unreadable: 'Image not readable.',
    file: 'Text files and images only.',
    large: 'File too large.',
    none: 'No image in the clipboard.',
    denied: 'No access to the clipboard.',
    here: 'Text only here.'
  }
}
