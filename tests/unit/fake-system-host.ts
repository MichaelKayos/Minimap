/**
 * Dialoge, Shell und Zwischenablage für Unit-Tests (architecture/47): jede Methode
 * ein `vi.fn`. Der Test reicht es weiter, wie der Zusammenbau die echten.
 */
import { vi } from 'vitest'
import type { ClipboardHost } from '../../src/main/ports/host-clipboard'
import type { DialogHost } from '../../src/main/ports/host-dialog'
import type { ShellHost } from '../../src/main/ports/host-shell'

export function fakeSystemHost() {
  const host = {
    dialog: {
      message: vi.fn<DialogHost['message']>(async () => 0),
      chooseFolder: vi.fn<DialogHost['chooseFolder']>(async () => null),
      chooseSaveFile: vi.fn<DialogHost['chooseSaveFile']>(async () => null),
      writeChosenFile: vi.fn<DialogHost['writeChosenFile']>(async () => ({ ok: true })),
      chooseFile: vi.fn<DialogHost['chooseFile']>(async () => null),
      fatal: vi.fn<DialogHost['fatal']>()
    },
    shell: {
      openUrl: vi.fn<ShellHost['openUrl']>(async () => {}),
      openPath: vi.fn<ShellHost['openPath']>(async () => null),
      openFolder: vi.fn<ShellHost['openFolder']>(async () => null),
      reveal: vi.fn<ShellHost['reveal']>(),
      trash: vi.fn<ShellHost['trash']>(async () => {})
    },
    clipboard: {
      readText: vi.fn<ClipboardHost['readText']>(async () => ''),
      writeImage: vi.fn<ClipboardHost['writeImage']>(async () => {}),
      writeText: vi.fn<ClipboardHost['writeText']>(async () => {}),
      readPaste: vi.fn<ClipboardHost['readPaste']>(async () => ({ kind: 'nothing' }))
    }
  }
  return host
}
