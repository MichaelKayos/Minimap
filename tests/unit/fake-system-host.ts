/**
 * Dialoge, Shell und Zwischenablage für Unit-Tests (technik/84): jede Methode
 * ein `vi.fn`, gesetzt über `provideSystemHost` wie im Zusammenbau.
 */
import { vi } from 'vitest'
import type { ClipboardHost } from '../../src/main/ports/host-clipboard'
import type { DialogHost } from '../../src/main/ports/host-dialog'
import type { ShellHost } from '../../src/main/ports/host-shell'
import { provideSystemHost } from '../../src/main/system-host'

export function fakeSystemHost() {
  const host = {
    dialog: {
      message: vi.fn<DialogHost['message']>(async () => 0),
      chooseFolder: vi.fn<DialogHost['chooseFolder']>(async () => null),
      fatal: vi.fn<DialogHost['fatal']>()
    },
    shell: {
      openUrl: vi.fn<ShellHost['openUrl']>(async () => {}),
      openPath: vi.fn<ShellHost['openPath']>(async () => null),
      reveal: vi.fn<ShellHost['reveal']>(),
      trash: vi.fn<ShellHost['trash']>(async () => {})
    },
    clipboard: {
      readText: vi.fn<ClipboardHost['readText']>(async () => ''),
      writeText: vi.fn<ClipboardHost['writeText']>(async () => {}),
      readPaste: vi.fn<ClipboardHost['readPaste']>(async () => ({ kind: 'nothing' }))
    }
  }
  provideSystemHost(host)
  return host
}
