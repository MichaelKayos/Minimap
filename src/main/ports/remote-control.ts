import type { RemoteDetails, RemoteAction } from '../../shared/remote'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { SessionStatus } from '../../shared/session'
export interface RemoteRow {
  id: string
  title: string
  project: string
  provider: string
  status: SessionStatus
  kind: 'native' | 'terminal'
}
export interface RemoteView {
  sequence: number
  status: SessionStatus
  turns: { prompt: string; answer: string }[]
  writable: boolean
  terminal?: { lines: string[]; row: number; column: number; interactive: boolean }
  requests?: Array<
    Extract<NativeSnapshot, { phase: 'active' }>['pending'][number] & { runId: string; canApprove: boolean }
  >
  control?: boolean
}
export interface RemoteChat {
  id: string
  current(): boolean
  list(): Promise<RemoteRow[]>
  read(id: string): Promise<RemoteView | undefined>
  send(id: string, prompt: string, sequence: number, authorized?: () => boolean): Promise<boolean>
  act?(input: RemoteAction, authorized: () => boolean): Promise<boolean>
  watch?(id: string, changed: () => void): { dispose(): void }
}
export interface RemoteShare {
  url: string
  code: string
  remembered(): boolean
  details?(): RemoteDetails
  invite?(): void
  manage?(id: string, control?: boolean): Promise<void>
  forget(): Promise<void>
  dispose(): void
}

export type RemoteControl = (chat: RemoteChat) => Promise<RemoteShare | { reason: 'certificate' | 'network' }>
