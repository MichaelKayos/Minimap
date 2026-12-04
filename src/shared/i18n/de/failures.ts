/**
 * Texte: siehe ../index.ts. Abschnitt `failures`: Meldungen, die der
 * Hauptprozess baut, vor allem `Failure.message`. Ausgaben von `claude` und
 * Meldungen eines `Error` hängt der Aufrufer roh an.
 */
import type { HostApp } from '../../session'

const hostApps: Record<HostApp, string> = {
  desktop: 'in der Claude-Desktop-App',
  vscode: 'in VS Code'
}

export const failures = {
  common: {
    unexpectedId: (id: string) => `Unerwartete ID: ${id}`,
    notInBackground: 'Die Session läuft nicht im Hintergrund.',
    noEnvironment: 'Dieses Fenster zeigt keine Umgebung.',
    /** `command` ist der Befehl, etwa `claude --bg`. */
    commandFailed: (command: string, exitCode: number | null) =>
      `„${command}“ ist gescheitert (Exit-Code ${exitCode}).`,
    exitCode: (exitCode: number) => `Exit-Code ${exitCode}.`,
    agentsNoList: '„claude agents --json“ lieferte keine Liste.'
  },
  /** Warum sich eine Session gerade nicht umbenennen lässt (shared/session.ts). */
  renameBlock: {
    notFree: 'Geht, sobald die Session frei ist.',
    notAttached: 'Geht, sobald die App angehängt ist.',
    unknownLocation: 'Der Ort der Session ist noch unbekannt.',
    inHostApp: (hostApp: HostApp) => `Läuft ${hostApps[hostApp]}, dort umbenennen.`,
    inTerminal: 'Im Terminal /rename tippen.'
  },
  rename: {
    gone: 'Die Session läuft nicht mehr in diesem Terminal. Noch einmal versuchen.',
    changing: 'Die Session wird gerade fortgesetzt oder beendet. Noch einmal versuchen.',
    notReady:
      'Die Eingabe der Session ist nicht leer, oder das Terminal zeigt gerade etwas anderes. ' +
      'Im Vollbild die Eingabe leeren oder zur Session zurückkehren, dann noch einmal umbenennen. ' +
      'Ist beides schon so, etwa nach Emojis im Namen: die Fenstergröße ändern, damit claude neu zeichnet.',
    notSent:
      'Der Befehl wurde nicht abgeschickt, weil er nicht wie getippt in der Eingabe steht. ' +
      'Bitte im Vollbild die Eingabe prüfen und leeren.',
    unconfirmed: 'Ob der Befehl angekommen ist, ließ sich nicht sehen. Bitte im Vollbild prüfen.',
    runsNow: 'Die Session läuft inzwischen.',
    emptyName: 'Der Name darf nicht leer sein.',
    sessionGone: 'Die Session gibt es in dieser Umgebung nicht mehr.',
    renaming: 'Die Session wird gerade umbenannt.'
  },
  newSession: {
    workspaceTrust: 'Claude Code verlangt eine Bestätigung für diesen Ordner.',
    bypassDisclaimer: 'Claude Code verlangt eine Bestätigung, bevor es ohne jede Rückfrage arbeitet.',
    endedInTerminal: (command: string, exitCode: number | null) =>
      `„${command}“ hat ohne neue Session aufgehört (Exit-Code ${exitCode}).`,
    notAFolder: (folder: string) => `Der Startordner „${folder}“ ist kein Ordner in der Umgebung.`,
    listFailed: (attachId: string) =>
      `Die Session ${attachId} ist gestartet, aber „claude agents --json“ ist gescheitert.`,
    notListed: (attachId: string) =>
      `Die Session ${attachId} ist gestartet, aber „claude agents --json“ nennt sie nicht.`
  },
  resume: {
    noHistory: 'Zu dieser Session gibt es in der Umgebung keinen Verlauf.',
    folderMissing: (folder: string) => `Der Arbeitsordner „${folder}“ fehlt.`,
    inTerminal: 'Die Session läuft inzwischen in einem Terminal.',
    elsewhere: 'Die Session läuft inzwischen woanders.',
    newId: 'Die Session läuft inzwischen unter einer neuen ID weiter.',
    listFailed: (attachId: string, error: string) =>
      `Die Session ${attachId} läuft im Hintergrund, aber „claude agents --json“ ist gescheitert (${error}). ` +
      'Ob sie eine Kopie ist, ließ sich nicht prüfen.',
    notListed: (attachId: string) =>
      `Die Session ${attachId} läuft im Hintergrund, aber „claude agents --json“ nennt sie nicht. ` +
      'Ob sie eine Kopie ist, ließ sich nicht prüfen.',
    copy: (attachId: string, removed: boolean) =>
      'Die Session läuft schon, „claude“ hat eine Kopie gestartet. ' +
      (removed ? 'Die App hat die Kopie beendet und entfernt.' : `Die Kopie ${attachId} ließ sich nicht entfernen.`)
  },
  claudeCheck: {
    notFound: 'Der Befehl „claude“ wurde nicht gefunden.',
    noList: (command: string) => `„${command}“ liefert keine Liste der Sessions.`,
    noAttach: '„claude attach“ wird nicht unterstützt.',
    couldNotRun: (command: string) => `Minimap konnte „${command}“ nicht ausführen.`
  },
  stop: {
    detachIncomplete: 'Die Terminalverbindung ließ sich nicht vollständig trennen.'
  },
  terminal: {
    connectTimeout: 'Zeitlimit beim Verbinden des Terminals überschritten.',
    openFailed: (error: string) => `Öffnen nicht möglich: ${error}`,
    startFailed: (code: number) => `Das Terminal konnte nicht gestartet werden (Code ${code}).`,
    connectionLost: 'Die Terminalverbindung ist abgebrochen.'
  },
  platform: {
    claudeExeMissing: 'Weder claude.exe noch claude.cmd wurde im PATH oder im Benutzerordner gefunden.',
    claudeTimeout: 'Zeitlimit für Claude Code überschritten.',
    claudeEnded: 'Claude Code wurde vorzeitig beendet.',
    workerEnded: (code: number) => `CLI-Arbeits-Thread wurde beendet (Code ${code}).`,
    loginShellTimeout: 'Zeitlimit der Login-Shell überschritten.',
    loginShellFailed: 'Die Login-Shell hat den Befehl nicht ausgeführt.'
  },
  explorer: {
    outside: 'Das Ziel fehlt oder liegt außerhalb der Umgebung.'
  },
  /** Abgewiesene Anfragen über IPC. Sie stehen auch im Protokoll. */
  router: {
    invalidInput: (channel: string, issue: string) => `Ungültige Eingabe für ${channel}: ${issue}`,
    tooManyArguments: 'mehr als ein Argument',
    expected: (path: string | undefined, expected: string) => `${path ?? 'Eingabe'}: erwartet ${expected}`,
    unknownSender: (channel: string) => `Unbekannter Absender für ${channel}.`
  }
}

export type FailuresMessages = typeof failures
