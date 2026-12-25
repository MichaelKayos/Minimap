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
  RemoteUnsaved,
  RemoteView
} from '../../shared/remote'
import type { Logger } from './logger'
import type { RemotePullAnswer, RemotePullList, RemotePullSessions } from '../../shared/remote/pulls'

/**
 * Vorgang der Fehlversuche, die keine Einladung beenden und deren Menge offen ist: bei offener Einladung ohne Code oder
 * bei zu vielen Geräten, und jeder ohne offene Einladung (je Absender gedrosselt, aber für beliebig viele Absender). Das
 * Protokoll führt sie in einer eigenen Datei: Eine Flut verdrängte sonst alle übrigen Zeilen (agenten-zugriff/58).
 */
export const UNLIMITED_ATTEMPT = 'remote-control.pairing.unlimited'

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
  /** Ändert die genannten Rechte; ohne `rights` entfernt es das Gerät. Ein Entzug gilt mit dem Aufruf, auch ungespeichert. */
  manage(id: string, rights?: Partial<RemoteRights>): Promise<RemoteUnsaved | undefined>
  /** Entfernt alle Geräte; geht auch nach `dispose` und noch einmal, wenn es sich nicht speichern ließ. */
  forget(): Promise<RemoteUnsaved | undefined>
  /** Der Entzug, der gilt, aber noch nicht in der Datei steht; stimmt auch nach `dispose`. */
  unsaved(): RemoteUnsaved['reason'] | undefined
  /** Schreibt diesen Entzug noch einmal und ändert sonst nichts; geht auch nach `dispose`. */
  save(): Promise<void>
  dispose(): void
}

/**
 * Beginnt die Freigabe. `log` nennt Fehlversuche beim Koppeln und das Ende jeder Einladung, nie den Code.
 * `unbuilt`: Die Handyseite fehlt in dieser Installation.
 */
export type RemoteControl = (
  chat: RemoteChat,
  log: Pick<Logger, 'info' | 'warn' | 'error'>
) => Promise<RemoteShare | { reason: 'certificate' | 'network' | 'unbuilt' }>
