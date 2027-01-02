/**
 * Texte: siehe ../index.ts. Abschnitt `failures`: Meldungen, die der
 * Hauptprozess baut, vor allem `Failure.message`. Ausgaben von `claude` und
 * Meldungen eines `Error` hängt der Aufrufer roh an.
 */
import { callRefusals, sessionRefusals } from './call-refusals'
import type { HostApp } from '../../session'

const hostApps: Record<HostApp, string> = {
  desktop: 'in der Claude-Desktop-App',
  vscode: 'in VS Code'
}

export const failures = {
  /** Warum ein Lauf gar nicht erst begann, als Wort (cli-aufrufe/53). */
  refusals: { ...callRefusals, ...sessionRefusals },
  profileFileType: 'Unerwarteter Dateityp im Profil.',
  providerRegistry: {
    chat: 'Die Chat-Instanz fehlt.',
    background: 'Die Hintergrundinstanz fehlt.',
    invalid: 'Eine Anbieterinstanz ist ungültig oder doppelt registriert.'
  },
  common: {
    launchDenied: 'Die Startfreigabe gilt nicht mehr.',
    signedOut: 'Nicht angemeldet. Melde das Konto unter Einstellungen → Konten an.',
    accountUnread: 'Die Sessions dieses Kontos sind gerade nicht lesbar.',
    removingWorktree: 'Der Worktree ist zum Entfernen reserviert. Die Session kann dort nicht starten.',
    /** Ein Fehler ohne Text. */
    unknown: 'Unbekannter Fehler.',
    /** Ein Fehler ohne Art (`unexpected`): Der Router hat ihn protokolliert, sein Text steht unter „Details“. */
    unexpected: 'Das hat nicht geklappt. Genaueres steht im Protokoll.',
    /** Klappt den ganzen Fehlertext auf. */
    details: 'Details',
    unexpectedId: (id: string) => `Unerwartete ID: ${id}`,
    notInBackground: 'Die Session läuft nicht im Hintergrund.',
    executionDenied: 'Die lokalen Regeln dieses Ordners erlauben diese Ausführung nicht.',
    noEnvironment: 'Dieses Fenster zeigt keinen Ordner.',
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
    sessionGone: 'Die Session gibt es in diesem Ordner nicht mehr.',
    renaming: 'Die Session wird gerade umbenannt.'
  },
  newSession: {
    storage: 'Session nicht gespeichert. Prüfe freien Speicherplatz und Schreibrechte und starte erneut.',
    workspaceTrust: 'Claude Code verlangt eine Bestätigung für diesen Ordner.',
    unclear:
      'Claude Code meldete keine eindeutige Startkennung. Prüfe laufende Sessions. Die Arbeitskopie bleibt vorsorglich belegt.',
    bypassDisclaimer: 'Claude Code verlangt eine Bestätigung, bevor es ohne jede Rückfrage arbeitet.',
    bypassDeclined:
      'Der Hinweis zu bypassPermissions ist nicht bestätigt. Ohne Bestätigung startet Claude Code keine Session ohne Rückfragen.',
    promptTooLong: 'Der Startprompt ist zu lang. Kürze ihn und starte erneut.',
    endedInTerminal: (command: string, exitCode: number | null) =>
      `„${command}“ hat ohne neue Session aufgehört (Exit-Code ${exitCode}).`,
    notAFolder: (folder: string) => `Der Startordner „${folder}“ liegt nicht im geöffneten Ordner.`,
    listFailed: (attachId: string) =>
      `Die Session ${attachId} ist gestartet, aber „claude agents --json“ ist gescheitert.`,
    notListed: (attachId: string) =>
      `Die Session ${attachId} ist gestartet, aber „claude agents --json“ nennt sie nicht.`,
    /** Der Worktree entstand nicht; der Grund als Wort, bei `exit` dazu Exit-Code und Meldung von Git. */
    worktreeFailed: (reason: string) => `Der Worktree wurde nicht angelegt: ${reason}.`,
    worktreeReasons: {
      unavailable: 'Git taugt in diesem Ordner nicht',
      exists: 'kein freier Name',
      exit: 'Git lehnte ab',
      missing: 'Git fehlt',
      timeout: 'Zeitlimit überschritten',
      failed: 'Git lief nicht bis zum Ende',
      refused: 'Name abgelehnt',
      cancelled: 'abgebrochen'
    },
    /** Abgebrochen (worktree-management/19): beim Anlegen, oder beim Kopieren und Vorbereiten. */
    worktreeCancelled: 'Anlegen des Worktrees abgebrochen. Der Worktree ist entfernt.',
    preparationCancelled: 'Vorbereitung abgebrochen. Der Worktree bleibt, nicht vorbereitet.',
    /** `worktree add` scheiterte, der Ordner steht aber als Worktree (worktree-management/17). */
    worktreeIncomplete: 'Git hat den Worktree nicht fertig angelegt.',
    notAWorktree: 'Dieser Worktree gehört nicht zum geöffneten Ordner.',
    /** Die Vorbereitung des Worktrees scheiterte (worktree-management/06); er steht trotzdem. */
    ignoredUnknown: 'Git nannte die ignorierten Dateien nicht. Aus .worktreeinclude wurde nichts kopiert.',
    copyFailed: (files: string) => `Nicht kopiert: ${files}.`,
    setupExit: (command: string, exitCode: number) => `„${command}“ endete mit Code ${exitCode}.`,
    setupStopped: (command: string, reason: string) => `„${command}“: ${reason}.`,
    setupReasons: {
      missing: 'die Shell startete nicht',
      timeout: 'Zeitlimit überschritten',
      cancelled: 'abgebrochen',
      failed: 'lief nicht bis zum Ende'
    }
  },
  resume: {
    noHistory: 'Zu dieser Session gibt es in diesem Ordner keinen Verlauf.',
    folderMissing: (folder: string) => `Der Arbeitsordner „${folder}“ fehlt.`,
    inTerminal: 'Die Session läuft inzwischen in einem Terminal.',
    elsewhere: 'Die Session läuft inzwischen woanders.',
    worktreeRemoved: 'Der Worktree dieser Session ist aufgeräumt. Sie lässt sich nur noch lesen.',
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
    register:
      'Freigabe nicht gespeichert. Prüfe Speicherplatz und Zugriffsrechte und starte Minimap danach neu. Bleibt der Fehler, sichere session-register.json. Melde das Problem ohne die Datei unter github.com/MichaelKayos/Minimap/issues.',
    unresponsive: 'Der Chat reagiert nicht.',
    detached: 'Abgetrennte Prozesse können weiterlaufen und Dateien ändern. Prüfe sie vor dem Fortsetzen.',
    force: 'Beenden erzwingen? Nicht gespeicherte Arbeit kann verloren gehen.',
    unclear: 'Der vorherige Prozess lässt sich nicht prüfen.',
    verify:
      'Setze nur fort, wenn der vorige Lauf beendet ist. Sonst könnten zwei Agenten gleichzeitig in diesen Chat schreiben.',
    verifyTicket:
      'Nur freigeben, wenn der frühere Lauf beendet ist. Der Autopilot darf das Ticket dann erneut starten.',
    releaseTicket: 'Ticket freigeben',
    resumeAction: 'Fortsetzen',
    forceAction: 'Beenden erzwingen',
    running: 'Der Chat läuft noch. Beende ihn zuerst im ursprünglichen Fenster.',
    previous: 'Der frühere Prozess läuft noch. Anhalten?',
    notSent: 'Minimap konnte den Stopp nicht sicher anfordern. Der Chat bleibt gesperrt.',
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
    gitTimeout: 'Zeitlimit für git überschritten.',
    gitEnded: 'git wurde vorzeitig beendet.',
    workerEnded: (code: number) => `CLI-Arbeits-Thread wurde beendet (Code ${code}).`,
    workerNoMemory: (detail: string) =>
      `Minimap konnte keinen Arbeits-Thread für Claude Code starten (${detail}). Meist ist der Speicher des Rechners voll; schließe Programme oder Sessions.`,
    loginShellTimeout: 'Zeitlimit der Login-Shell überschritten.',
    loginShellFailed: 'Die Login-Shell hat den Befehl nicht ausgeführt.'
  },
  explorer: {
    outside: 'Das Ziel fehlt oder liegt außerhalb des Ordners.'
  },
  /** Warum „Speichern“ in der Vorschau nicht ging (`FileSaveResult.message`). */
  save: {
    outside: 'Der Pfad liegt nicht in der Umgebung.',
    linkOutside: 'Der Verweis führt zu einem Ziel außerhalb der Umgebung.',
    linkMissing: 'Das Ziel des Verweises gibt es nicht.',
    folderGone: 'Der Ordner dieser Datei gibt es nicht mehr.',
    noPermission: 'Dafür fehlen die Rechte.',
    readOnly: 'Die Datei oder das Laufwerk ist schreibgeschützt.',
    diskFull: 'Es ist kein Speicherplatz mehr frei.',
    notSaved: 'Die Datei ließ sich nicht speichern.',
    isFolder: 'Das ist ein Ordner.',
    existsNow: 'Die Datei gibt es inzwischen.',
    invalidInput: 'Die Eingabe ist ungültig.',
    notAFile: 'Das ist keine normale Datei.',
    changed: 'Die Datei wurde außerhalb geändert.',
    tooLarge: 'Die Datei wäre größer als 1 MB. So große Dateien bearbeitet die App nicht.'
  },
  /** Warum eine Datei der Umgebung nicht ging, je Grund des Datei-Ports (`fileProblemText`, reliability/09). */
  file: {
    missing: 'Den Eintrag oder seinen Ordner gibt es nicht.',
    notAFile: 'Dort liegt etwas anderes, etwa ein Ordner statt einer Datei.',
    outside: 'Der Pfad liegt nicht in der Umgebung.',
    tooLarge: 'Die Datei ist zu groß.',
    notText: 'Die Datei ist kein Text.',
    locked: 'Ein anderes Programm hält die Datei.',
    changed: 'Die Datei wurde inzwischen geändert.',
    exists: 'Dort gibt es schon etwas.',
    denied: 'Dafür fehlen die Rechte.',
    noSpace: 'Es ist kein Speicherplatz mehr frei.',
    readOnly: 'Das Laufwerk ist nur lesbar.',
    credentialFile: 'Die Datei steht in der Liste „Dateien mit Zugangsdaten“.',
    failed: 'Das ging nicht.',
    /** `entry`: relativ zur Umgebung; `problem`: einer der Sätze oben. */
    at: (entry: string, problem: string) => `${entry}: ${problem}`,
    /** Beim Löschen: Das Zurückbenennen nach der Probe ging schief. */
    leftAs: (problem: string, name: string) => `${problem} Er liegt jetzt unter dem Namen „${name}“.`
  },
  /** Abgewiesene Anfragen über IPC. Sie stehen auch im Protokoll. */
  router: {
    invalidInput: (channel: string, issue: string) => `Ungültige Eingabe für ${channel}: ${issue}`,
    tooManyArguments: 'mehr als ein Argument',
    expected: (path: string | undefined, expected: string) => `${path ?? 'Eingabe'}: erwartet ${expected}`,
    unknownSender: (channel: string) => `Unbekannter Absender für ${channel}.`,
    refusedClient: (channel: string, kind: string) => `${channel} ist für die Verbindung ${kind} nicht freigegeben.`,
    unknownChannel: (channel: string) => `Kein Handler für ${channel}.`,
    connectionClosed: 'Die Verbindung zum Kern ist geschlossen.',
    messageFailed: 'Das hat nicht geklappt. Genaueres steht im Protokoll.'
  }
}

export type FailuresMessages = typeof failures
