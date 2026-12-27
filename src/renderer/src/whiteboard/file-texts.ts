/** Worte zu den Dateien der Whiteboards (app-whiteboards/05). */
import { FILE_REASONS, fileReasonText, type FileReason } from '../../../shared/file-problem'
import { isoDay } from '../../../shared/template-variables/app'
import type { Messages } from '../../../shared/i18n'
import type { WhiteboardReason } from '../../../shared/whiteboard/saved'

const isFileReason = (reason: WhiteboardReason): reason is FileReason =>
  (FILE_REASONS as readonly string[]).includes(reason)

/** Der Satz zu einem Grund. */
export function whiteboardReasonText(reason: WhiteboardReason, m: Messages): string {
  if (reason === 'exists') return m.whiteboard.reasons.exists
  return isFileReason(reason) ? fileReasonText(reason, m.failures.file) : m.whiteboard.reasons[reason]
}

const two = (value: number): string => String(value).padStart(2, '0')

/** Der Vorschlag beim ersten Speichern: „Whiteboard 2026-08-01 14.05“. */
export function suggestedName(now: Date): string {
  return `Whiteboard ${isoDay(now)} ${two(now.getHours())}.${two(now.getMinutes())}`
}
