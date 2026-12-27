import type { createWhiteboardLibrary, WhiteboardPlace } from '@src/main/ipc/plugins/canvas/library'
import type { AbsolutePath } from '@src/shared/brands'

/** Legt ein Board aus einer Vorlage an wie der Dialog: erst die Vorschau, dann mit deren Stand. */
export async function fromTemplate(
  library: ReturnType<typeof createWhiteboardLibrary>,
  place: WhiteboardPlace,
  name: string,
  choice: { id: string; environment: AbsolutePath | undefined }
) {
  const preview = await library.previewFromTemplate(place, choice)
  return library.createFromTemplate(place, name, { ...choice, hash: 'text' in preview ? preview.hash : '' })
}
