import type {
  RemoteAction,
  RemoteDetails,
  RemoteHistory,
  RemoteOffer,
  RemoteProject,
  RemoteReceipt,
  RemoteRow,
  RemoteStart,
  RemoteStarted,
  RemoteView
} from '../../shared/remote'
import type { RemotePullAnswer, RemotePullList, RemotePullSessions } from '../../shared/remote/pulls'

/** Neue Sessions vom Handy (remote-control/10). Das Recht dazu prüft der Server je Gerät, alles andere der Hauptprozess. */
export interface RemoteStarts {
  projects(): RemoteProject[]
  /** Ohne offenes Projekt mit dieser Kennung nichts. */
  offer(project: string): Promise<RemoteOffer | undefined>
  start(input: RemoteStart, authorized: () => boolean): Promise<RemoteStarted>
}
/** Die Pull Requests der offenen Projekte (remote-control/12). Nur Lesen: Einen Weg zum Ändern gibt es nicht. */
export interface RemotePulls {
  /** Ob eine Erweiterung sie anbietet; ohne sie gibt es den Bereich auf dem Handy nicht. */
  available(): boolean
  list(): Promise<RemotePullList>
  /** Ohne diesen Pull Request in einem offenen Projekt nichts. */
  read(id: string): Promise<RemotePullAnswer | undefined>
  /** Seine laufenden Sessions; `startIn` nimmt der Server Geräten ohne das Recht zu starten. */
  sessions(id: string): Promise<RemotePullSessions | undefined>
}
/** Die Rechte, die ein Gerät einzeln bekommt; anfangs hat es keines. */
export interface RemoteRights {
  control: boolean
  start: boolean
}
export interface RemoteChat {
  id: string
  current(): boolean
  list(): Promise<RemoteRow[]>
  read(id: string): Promise<RemoteView | undefined>
  /** Der Verlauf vor dem Eintrag `before`, für Sessions, die das Handy nur liest. */
  earlier(id: string, before: number): Promise<RemoteHistory | undefined>
  send(id: string, prompt: string, sequence: number, authorized?: () => boolean): Promise<RemoteReceipt>
  act(input: RemoteAction, authorized: () => boolean): Promise<RemoteReceipt>
  starts: RemoteStarts
  pulls: RemotePulls
  watch(id: string, changed: () => void): { dispose(): void }
}
export interface RemoteShare {
  url: string
  code: string
  remembered(): boolean
  details(): RemoteDetails
  invite(): void
  /** Ändert die genannten Rechte; ohne `rights` entfernt es das Gerät. */
  manage(id: string, rights?: Partial<RemoteRights>): Promise<void>
  forget(): Promise<void>
  dispose(): void
}

/** `unbuilt`: Die Handyseite fehlt in dieser Installation. */
export type RemoteControl = (
  chat: RemoteChat
) => Promise<RemoteShare | { reason: 'certificate' | 'network' | 'unbuilt' }>
