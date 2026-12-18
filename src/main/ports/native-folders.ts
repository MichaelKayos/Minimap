import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Disposable } from './disposable'
import type { NativeReply } from './native-agent-provider'

interface Folder {
  key: string
  path: AbsolutePath
}
type WriterKind = 'git' | 'chat' | 'direct' | 'workflow' | 'terminal' | 'automatic'
type ConfirmGitWrite = (path: AbsolutePath, owners: Pick<CheckoutWriter, 'kind' | 'label'>[]) => Promise<boolean>
export interface CheckoutWriter {
  kind: WriterKind
  label?: string | undefined
  /** Bereits durch die Workflow-Zustellung reservierte Zielsession. */
  reuse?: SessionId
  /** Ein Mensch startet und hat die Belegung in der Ordnerwahl gesehen (ADR 0024). Nur er teilt einen Ordner. */
  attended?: true | undefined
  /** Erst nach sicherem Start und nur bis zur Anforderung des Stopps. */
  canShare?: () => boolean
  /** Nur die Git-Leiste fragt vor Eingriffen in fremde Arbeit. */
  confirmGitWrite?: ConfirmGitWrite
}
export interface CheckoutLease extends Disposable {
  /** Vor der Git-Wirkung die Belegung der ursprünglichen Zustimmung erneut prüfen. */
  checkWriters?(): Promise<() => boolean>
}
export interface NativeFolders {
  list(root: AbsolutePath): Promise<NativeReply<(Folder & { busy: boolean })[]>>
  claim(
    root: AbsolutePath,
    key: string | undefined,
    writer: boolean,
    owner?: CheckoutWriter
  ): Promise<NativeReply<Folder & Disposable>>
  claimWriter(root: AbsolutePath, cwd: AbsolutePath, owner: CheckoutWriter): Promise<NativeReply<CheckoutLease>>
}
