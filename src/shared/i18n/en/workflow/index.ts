/** Texte: siehe ../../index.ts. Abschnitt `workflow`, nach Bereichen geteilt. */
import type { Messages } from '../../de'
import { handoff } from './handoff'
import { reviewHistory } from './review-history'
import { reviewChat } from './review-chat'
import { delivery } from './delivery'
import { ticketNotes } from './ticket-notes'
import { reviewSeries } from './review-series'
import { reviewList } from './review-list'
import { review } from './review'
import { runbook } from './runbook'
import { extraChanges } from './extra-changes'
import { guide } from './guide'
import { pointEvidence } from './point-evidence'
import { reviewBug } from './review-bug'
import { quickAccept } from './quick-accept'
import { requirementsImport } from './requirements-import'
import { releases } from './releases'
import { board } from './board'
import { ticket } from './ticket'
import { dialogs } from './dialogs'
import { settings } from './settings'
import { session } from './session'
import { promptTexts } from './prompt-texts'

export const workflow: Messages['workflow'] = {
  handoff,
  reviewHistory,
  reviewChat,
  delivery,
  ticketNotes,
  reviewSeries,
  reviewList,
  review,
  runbook,
  extraChanges,
  guide,
  pointEvidence,
  reviewBug,
  quickAccept,
  requirementsImport,
  releases,
  promptTexts,
  ...board,
  ...ticket,
  ...dialogs,
  ...settings,
  ...session
}
