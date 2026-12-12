import type { PaneId } from '../../../shared/pane'

export const paneElementId = (pane: PaneId): string => 'workspace-pane-' + pane

/** Das Feld `pane` im DOM; mit `inside` sein Terminal oder seine Vorschau, die die Tastatur nehmen. */
export function activePaneElement(
  pane: PaneId | undefined,
  inside = false,
  root: ParentNode = document
): HTMLElement | undefined {
  if (pane === undefined) return undefined
  const element = root.querySelector<HTMLElement>(`[data-pane="${pane}"]`) ?? undefined
  return inside
    ? (element?.querySelector<HTMLElement>('.xterm-helper-textarea, .file-preview .body') ?? undefined)
    : element
}
