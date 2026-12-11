/** Der deutsche Katalog. Er ist die Quelle: Sein Typ ist `Messages`. */
import { dialogs } from './dialogs'
import { environment } from './environment'
import { failures } from './failures'
import { files } from './files'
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
  sidebar
}

export type Messages = typeof de
