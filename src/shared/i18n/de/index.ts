/** Der deutsche Katalog. Er ist die Quelle: Sein Typ ist `Messages`. */
import { dialogs } from './dialogs'
import { environment } from './environment'
import { failures } from './failures'
import { files } from './files'
import { language } from './language'
import { menu } from './menu'
import { sessionDialogs } from './sessionDialogs'
import { start } from './start'
import { status } from './status'

export const de = { language, status, start, menu, dialogs, failures, environment, files, sessionDialogs }

export type Messages = typeof de
