import type { AbsolutePath } from '../../shared/brands'
import type { Disposable } from './disposable'
import type { NativeReply } from './native-agent-provider'

interface Folder {
  key: string
  path: AbsolutePath
}
export interface NativeFolders {
  list(root: AbsolutePath): Promise<NativeReply<(Folder & { busy: boolean })[]>>
  claim(root: AbsolutePath, key: string | undefined, writer: boolean): Promise<NativeReply<Folder & Disposable>>
}
