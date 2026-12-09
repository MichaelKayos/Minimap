import { shortcutsFor } from '../shell/shortcuts'
import { api } from './api'

/** Die Kürzel dieses Systems, für Tooltips und Hinweise. */
export const appShortcut = shortcutsFor(api.host)
