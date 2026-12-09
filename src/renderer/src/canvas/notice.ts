/** Der Hinweis über der Canvas: welcher Text, welche Art; rein, ohne Oberfläche. */
import type { CanvasNotice } from '../composables/use-canvas-document'
import { conflictLabel } from './interaction'

export interface NoticeTexts {
  overwritten(what: string, more: number): string
  saveFailed(message: string): string
  invalid: string
  deleted: string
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
  return { kind: notice.kind, text: notice.kind === 'invalid' ? texts.invalid : texts.deleted }
}

/** Die Knöpfe im Hinweis, je Art; die Komponente weiß, was jeder tut. */
export type NoticeAction = 'undoOverwritten' | 'dismiss' | 'restore' | 'close' | 'retry'

const ACTIONS: Record<CanvasNotice['kind'], NoticeAction[]> = {
  overwritten: ['undoOverwritten', 'dismiss'],
  deleted: ['restore', 'close'],
  saveFailed: ['retry'],
  invalid: []
}

export function noticeActions(kind: CanvasNotice['kind'] | undefined): NoticeAction[] {
  return kind ? ACTIONS[kind] : []
}
