/**
 * Die Texte der Startseite in beiden Sprachen (performance/11): alles, was vor dem ersten Bild oder auf der Startseite
 * steht. Nur diese Teile des Katalogs lädt der Einstieg der Oberfläche; `npm run budget` meldet jeden anderen. Die
 * übrigen Texte kommen mit der ersten nachgeladenen Ansicht (`use-i18n.ts`).
 *
 * Ein Teil kommt nur dazu, wenn Code des Einstiegs ihn liest; sein Typ ist derselbe wie in `Messages`.
 */
import { costs as costsDe } from './de/costs'
import { environment as environmentDe } from './de/environment'
import { failures as failuresDe } from './de/failures'
import { gitActions as gitActionsDe } from './de/git-actions'
import { mcpServer as mcpServerDe } from './de/mcp-server'
import { sandbox as sandboxDe } from './de/sandbox'
import { search as searchDe } from './de/search'
import { sessionDialogs as sessionDialogsDe } from './de/sessionDialogs'
import { start as startDe } from './de/start'
import { status as statusDe } from './de/status'
import { whiteboard as whiteboardDe } from './de/whiteboard'
import { costs as costsEn } from './en/costs'
import { environment as environmentEn } from './en/environment'
import { failures as failuresEn } from './en/failures'
import { gitActions as gitActionsEn } from './en/git-actions'
import { mcpServer as mcpServerEn } from './en/mcp-server'
import { sandbox as sandboxEn } from './en/sandbox'
import { search as searchEn } from './en/search'
import { sessionDialogs as sessionDialogsEn } from './en/sessionDialogs'
import { start as startEn } from './en/start'
import { status as statusEn } from './en/status'
import { whiteboard as whiteboardEn } from './en/whiteboard'
import type { Messages } from './index'
import type { Language } from './language'

const de = {
  costs: costsDe,
  environment: environmentDe,
  failures: failuresDe,
  gitActions: gitActionsDe,
  mcpServer: mcpServerDe,
  sandbox: sandboxDe,
  search: searchDe,
  sessionDialogs: sessionDialogsDe,
  start: startDe,
  status: statusDe,
  whiteboard: whiteboardDe
} satisfies Partial<Messages>

export type StartMessages = typeof de

const en: StartMessages = {
  costs: costsEn,
  environment: environmentEn,
  failures: failuresEn,
  gitActions: gitActionsEn,
  mcpServer: mcpServerEn,
  sandbox: sandboxEn,
  search: searchEn,
  sessionDialogs: sessionDialogsEn,
  start: startEn,
  status: statusEn,
  whiteboard: whiteboardEn
}

const catalogues: Record<Language, StartMessages> = { de, en }

export const startMessagesFor = (language: Language): StartMessages => catalogues[language]
