/**
 * Dialoge, Shell und Zwischenablage des Systems (Ports `ports/host-dialog.ts`,
 * `host-shell.ts`, `host-clipboard.ts`). Die echten kommen aus
 * `app/host-parts.ts`, im E2E Fakes; `app/compose.ts` reicht sie weiter.
 */
import type { ClipboardHost } from '../ports/host-clipboard'
import type { DialogHost } from '../ports/host-dialog'
import type { ShellHost } from '../ports/host-shell'

export interface SystemHost {
  dialog: DialogHost
  shell: ShellHost
  clipboard: ClipboardHost
}
