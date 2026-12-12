/** Der deutsche Katalog. Er ist die Quelle: Sein Typ ist `Messages`. */
import { nativeReferences } from './native-references'
import { nativeOptions } from './native-options'
import { nativeChat } from './native-chat'
import { dialogs } from './dialogs'
import { environment } from './environment'
import { failures } from './failures'
import { files } from './files'
import { inbox } from './inbox'
import { inboxProfile } from './inboxProfile'
import { language } from './language'
import { menu } from './menu'
import { sessionDialogs } from './sessionDialogs'
import { setup } from './setup'
import { sidebar } from './sidebar'
import { start } from './start'
import { status } from './status'
import { workflow } from './workflow'
import { workspace } from './workspace'

export const de = {
  nativeReferences,
  nativeOptions,
  nativeChat,
  language,
  status,
  start,
  menu,
  dialogs,
  failures,
  environment,
  files,
  sessionDialogs,
  workflow,
  workspace,
  setup,
  inbox,
  inboxProfile,
  sidebar,
  nativeDecision: {
    command: 'Befehl ausführen?',
    file: 'Dateiänderung erlauben?',
    question: 'Rückfrage',
    approve: 'Einmal erlauben',
    deny: 'Ablehnen',
    reply: 'Antworten',
    waiting: 'Warte auf Bestätigung …',
    failed: 'Antwort nicht bestätigt. Bitte prüfe den Lauf.'
  }
}

export type Messages = typeof de
