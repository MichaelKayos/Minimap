import type { AbsolutePath } from '../../shared/brands'
import type { DraftRead, DraftWrite, DraftWritten } from '../../shared/markdown-draft'
import type { LocalVersion } from '../../shared/markdown-history'

export interface VersionHistory {
  read(): LocalVersion[] | undefined
  load(id: string): string | undefined
  store(previous: LocalVersion[], id: string, text: string): boolean
  commit(previous: LocalVersion[], entries: LocalVersion[]): boolean
}

export interface EditorProfile {
  history(root: AbsolutePath): VersionHistory
  readDraft(root: AbsolutePath, path: string): DraftRead
  writeDraft(root: AbsolutePath, change: DraftWrite): DraftWritten
  confirmations(root: AbsolutePath): ((id: string, version: string) => boolean) | undefined
  confirm(root: AbsolutePath, id: string, version: string | undefined): boolean
}
