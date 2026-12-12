import { paneIdOf, type PaneId } from '../../../shared/pane'
import { activePaneOf, advance, arrangementOf, type Frame } from '../frame/main-view'
import { capacityFor, expandFixed, fitFixed } from '../frame/fixed-layout'
import { paneById, type Content, type Edge } from '../frame/layout'
import { useDialogsStore } from '../stores/dialogs'

interface Destination {
  pane: PaneId | 'root'
  edge: Edge
}

interface FixedOptions {
  content?: Content
  label: string
  target?: Destination
}

/** Klärt die Kapazität und alle Abgänge vor dem Füllen oder Starten. */
export function createFixedPlacement(
  current: () => Frame,
  accept: (before: Frame, after: Frame) => Promise<boolean>
): (options: FixedOptions) => Promise<PaneId | undefined> {
  const dialogs = useDialogsStore()
  return async ({ content, label, target }) => {
    const before = current()
    const layout = arrangementOf(before)
    if (!layout?.fixed) return undefined
    const shown = before.view.kind === 'detail' && target ? activePaneOf(before.view) : undefined
    const detail = shown && !paneById(layout, shown.id) ? shown : undefined
    const anchor = target && target.pane !== 'root' && paneById(layout, target.pane) ? target.pane : layout.active
    let remaining = before.paneCount
    let plan = fitFixed(layout, detail, content, anchor)
    if (!plan) {
      const request = capacityFor(layout, detail, content, target?.pane)
      const choice = await dialogs.chooseCapacity({ ...request, label })
      if (choice?.mode === 'expand') {
        plan = expandFixed(layout, detail, content, anchor, target?.edge ?? 'right', () => paneIdOf(++remaining))
      } else if (choice && request.replacements.some(({ pane }) => pane === choice.pane)) {
        plan = fitFixed(layout, detail, content, anchor, choice.pane)
      }
    }
    if (!plan) return undefined
    const frame = advance(before, { type: 'arrange', layout: plan.layout })
    const after = { ...frame, paneCount: Math.max(frame.paneCount, remaining) }
    return (await accept(before, after)) ? plan.pane : undefined
  }
}
