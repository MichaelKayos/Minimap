/** Der Hinweis über der Canvas (welcher Text, welche Art) und in welchem Stand sie ist (`CanvasMode`); rein, ohne Oberfläche. */
import type { MergeConflict } from '../../../shared/canvas/merge'
import type { CanvasDoc } from '../../../shared/canvas/model'
import type { ViewMode } from '../preview/file-view'
import { conflictLabel } from './interaction'

export type CanvasNotice =
  /** `mine` ist der eigene Stand von vor dem Zusammenführen, für `restoreOverwritten`. */
  | { kind: 'overwritten'; conflicts: MergeConflict[]; mine: CanvasDoc }
  | { kind: 'invalid' }
  | { kind: 'deleted' }
  | { kind: 'saveFailed'; message: string }
  /** Das Board nutzt eine neuere Erweiterung unter `metadata.minimap`: nur ansehen (whiteboard-canvas/03). */
  | { kind: 'newerFormat' }

/** Der Stand der Canvas: der Stand einer eigenen Ansicht der Vorschau (`ViewMode`). */
export type CanvasMode = ViewMode

export interface NoticeTexts {
  overwritten(what: string, more: number): string
  saveFailed(message: string): string
  invalid: string
  deleted: string
  newerFormat: string
}

interface NoticeView {
  kind: CanvasNotice['kind']
  text: string
}

export function noticeView(notice: CanvasNotice | undefined, texts: NoticeTexts): NoticeView | undefined {
  if (!notice) return undefined
  if (notice.kind === 'overwritten') {
    const first = notice.conflicts[0]
    const what = first ? conflictLabel(notice.mine, first) : ''
    return { kind: notice.kind, text: texts.overwritten(what, notice.conflicts.length - 1) }
  }
  if (notice.kind === 'saveFailed') return { kind: notice.kind, text: texts.saveFailed(notice.message) }
  return { kind: notice.kind, text: texts[notice.kind] }
}

/** Die Knöpfe im Hinweis, je Art; die Komponente weiß, was jeder tut. */
export type NoticeAction = 'undoOverwritten' | 'dismiss' | 'restore' | 'close' | 'retry'

const ACTIONS: Record<CanvasNotice['kind'], NoticeAction[]> = {
  overwritten: ['undoOverwritten', 'dismiss'],
  deleted: ['restore', 'close'],
  saveFailed: ['retry'],
  invalid: [],
  newerFormat: []
}

export function noticeActions(kind: CanvasNotice['kind'] | undefined): NoticeAction[] {
  return kind ? ACTIONS[kind] : []
}

/**
 * Der Hinweis über der Fläche, solange eine Datei im Standardprogramm aufgeht (`status`), oder
 * wenn es nicht ging (`alert`, mit dem Grund); sonst keiner.
 */
export function openBanner(
  opening: boolean,
  failure: string,
  texts: { opening: string; openFailed(reason: string): string }
) {
  if (opening) return { role: 'status', busy: true, text: texts.opening }
  return failure ? { role: 'alert', busy: undefined, text: texts.openFailed(failure) } : undefined
}
