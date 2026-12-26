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
import type { RemoteAttached } from '../../shared/remote/images'
import type {
  RemoteAgentAnswer,
  RemoteAgentDone,
  RemoteAgentOrder,
  RemoteAgentProject
} from '../../shared/remote/agents'
import type { RemoteInboxAnswer, RemoteInboxDone, RemoteInboxList, RemoteInboxOrder } from '../../shared/remote/inbox'
import type { RemoteKnownProject, RemoteProjectOpen, RemoteProjectOpened } from '../../shared/remote/projects'
import type { RemoteTarget, RemotePublish, RemotePublished } from '../../shared/remote/publish'
import type {
  RemoteHanded,
  RemoteHandover,
  RemotePullAnswer,
  RemotePullList,
  RemotePullSessions,
  RemoteWaiting
} from '../../shared/remote/pulls'
import type { Logger } from './logger'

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
/** Der Projektumschalter (remote-control/83). */
export interface RemoteProjects {
  /** Die offenen Projekte, dann die zuletzt geöffneten; `closed` nimmt der Server Geräten ohne das Recht zu starten. */
  list(): RemoteKnownProject[]
  /** Öffnet am Rechner ein Fenster für das Projekt; braucht wie ein Start das Recht dazu. */
  open(order: RemoteProjectOpen, authorized: () => boolean): Promise<RemoteProjectOpened>
}
/** Der Draft-PR einer Idee (remote-control/22); braucht wie ein Start das Recht dazu. */
export interface RemoteIdeas {
  place(id: string): Promise<RemoteTarget>
  publish(input: RemotePublish, authorized: () => boolean): Promise<RemotePublished>
}
/** Die Pull Requests der offenen Projekte (remote-control/12). Ändern lässt sich nur die Übergabe an den Autopiloten. */
export interface RemotePulls {
  /** Ob eine Erweiterung sie anbietet; ohne sie gibt es den Bereich auf dem Handy nicht. */
  available(): boolean
  list(): Promise<RemotePullList>
  /** Welche auf eine Antwort warten. Dafür sieht der Rechner nur alle paar Minuten auf GitHub nach. */
  waiting(): Promise<RemoteWaiting>
  /** Gleicht jetzt mit GitHub ab; die nächste Liste nennt den Stand oder den Grund. */
  sync(): Promise<object>
  /** Ohne diesen Pull Request in einem offenen Projekt nichts. */
  read(id: string): Promise<RemotePullAnswer | undefined>
  /** Seine laufenden Sessions; `startIn` nimmt der Server Geräten ohne das Recht zu starten. */
  sessions(id: string): Promise<RemotePullSessions | undefined>
  /** Übergabe an den Autopiloten und zurück (remote-control/23); braucht wie ein Start das Recht dazu. */
  hand(input: RemoteHandover, authorized: () => boolean): Promise<RemoteHanded>
}
/** Die Inbox der offenen Projekte (remote-control/80). Lesen darf sie jedes gekoppelte Gerät; schreiben braucht das Recht zu starten. */
export interface RemoteInbox {
  /** Ob eine Erweiterung sie anbietet; ohne sie gibt es den Bereich auf dem Handy nicht. */
  available(): boolean
  list(): Promise<RemoteInboxList>
  /** Ohne diese Unterhaltung in einem offenen Projekt nichts. */
  read(id: string): Promise<RemoteInboxAnswer | undefined>
  act(order: RemoteInboxOrder, authorized: () => boolean): Promise<RemoteInboxDone>
}
/** Die Agenten der offenen Projekte (remote-control/81). Ändern braucht beide Rechte: Es bestimmt, was künftige Läufe dürfen. */
export interface RemoteAgents {
  available(): boolean
  list(): Promise<RemoteAgentProject[]>
  read(project: string, id: string): Promise<RemoteAgentAnswer | undefined>
  order(order: RemoteAgentOrder, authorized: () => boolean): Promise<RemoteAgentDone>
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
  /** `mayStart`: ob das Gerät Sessions starten darf; der Chat einer Idee beginnt nach seinem Ende einen neuen Lauf. */
  send(
    id: string,
    prompt: string,
    sequence: number,
    authorized?: () => boolean,
    mayStart?: () => boolean,
    attached?: RemoteAttached
  ): Promise<RemoteReceipt>
  act(input: RemoteAction, authorized: () => boolean): Promise<RemoteReceipt>
  projects: RemoteProjects
  starts: RemoteStarts
  ideas: RemoteIdeas
  pulls: RemotePulls
  inbox: RemoteInbox
  agents: RemoteAgents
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
 * `invites`: Ohne gekoppeltes Gerät steht sofort eine Einladung offen; `false`, wenn niemand vor dem Rechner sitzen muss.
 * `unbuilt`: Die Handyseite fehlt in dieser Installation.
 */
export type RemoteControl = (
  chat: RemoteChat,
  log: Pick<Logger, 'info' | 'warn' | 'error'>,
  invites?: boolean
) => Promise<RemoteShare | { reason: 'certificate' | 'network' | 'unbuilt' }>
