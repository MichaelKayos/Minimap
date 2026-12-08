/**
 * Dialoge, Shell und Zwischenablage des Systems, die `app/compose.ts` einmal
 * setzt (Ports `ports/host-dialog.ts`, `host-shell.ts`, `host-clipboard.ts`),
 * wie `app-data.ts`. Die echten kommen aus `app/host-parts.ts`, im E2E Fakes.
 */
import type { ClipboardHost } from './ports/host-clipboard'
import type { DialogHost } from './ports/host-dialog'
import type { ShellHost } from './ports/host-shell'

export interface SystemHost {
  dialog: DialogHost
  shell: ShellHost
  clipboard: ClipboardHost
}

let provided: SystemHost | undefined

export function provideSystemHost(host: SystemHost): void {
  provided = host
}

function systemHost(): SystemHost {
  if (!provided) throw new Error('provideSystemHost fehlt.')
  return provided
}

export const dialogHost = (): DialogHost => systemHost().dialog
export const shellHost = (): ShellHost => systemHost().shell
export const clipboardHost = (): ClipboardHost => systemHost().clipboard
