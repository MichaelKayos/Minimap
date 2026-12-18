import type { Messages } from '../de'
export const imageInsert: Messages['imageInsert'] = {
  title: 'Insert image',
  fallback: 'Image',
  name: 'File name without extension',
  folder: 'Folder relative to the Markdown file',
  hint: 'A copy is saved with a number added if the name is taken. Removing the link keeps the copy.',
  invalid: 'Enter a valid file name and a relative subfolder.',
  type: 'Choose a PNG, JPEG, GIF or WebP image.',
  changed: 'The draft has changed. Insert the image again.',
  saved: (path) => `The draft has changed. The image was saved to “${path}”. The link was not inserted.`,
  insert: 'Save and insert'
}
