/**
 * Naht „PTY“: ein Prozess in einem Pseudoterminal, ohne node-pty und ohne
 * Electron. Umgesetzt in `adapters/node-pty/` (Unix im Hauptprozess, Windows
 * über den Helfer in `adapters/node-pty/win32/`). Signatur aus dem Review,
 * Abschnitt C (`docs/review/tauri-readiness.md`).
 */
import type { RunProvider } from '../../shared/agent-api/caller'
import type { SessionId } from '../../shared/brands'
import type { PtyExit } from '../../shared/terminal'
import type { Disposable } from './disposable'

/** Steht in `shared`, weil der Text dazu (`terminalNotice`) dort entsteht. */
export type { PtyExit }

/**
 * Was das Beenden durch die App trifft (terminal/25, ADR 0018, entschieden
 * 2026-12-10). `session`: Shells; alles, was am Terminal hängt, auch was seinen
 * Elternteil verloren hat. `descendants`: Session- und Start-Terminals
 * (`claude attach`, `claude --bg`); nur die Nachkommen über die Elternkette,
 * nie, wer sich gelöst hat oder umgehängt wurde, damit der Hintergrunddienst
 * von Claude Code und seine Sessions nie getroffen werden.
 */
export type PtyProcessTree = 'session' | 'descendants'

export interface PtySpawnRequest {
  file: string
  args: readonly string[]
  cwd: string
  env: Record<string, string>
  cols: number
  rows: number
  tree: PtyProcessTree
  /**
   * Die Session, die selbst in dieser PTY läuft (direkte Sessions wie Gemini im Terminal); dann bekommt sie ein Token
   * je Session (`withSessionTokens`, agenten-zugriff/15). Der Adapter sieht das Feld nie.
   */
  agentSession?: SessionId
  /**
   * Der Lauf eines Agenten, der als Shell in dieser PTY startet und den Server `minimap` bekam (Codex im Terminal,
   * agenten-zugriff/29): Sein Token je Session gilt auch für die Interaktionsseiten. Der Adapter sieht das Feld nie.
   */
  agentRun?: TerminalRun
}

/** Die Kennung, die Minimap dem Terminal beim Start gab, und der Anbieter des Laufs darin. */
export interface TerminalRun {
  readonly sessionId: SessionId
  readonly provider: RunProvider
}

/**
 * Ein Prozess unter dem Prozess eines Terminals (terminal/49, terminal/74, ADR
 * 0026). `cpu` und `memory` fehlen, wo der Adapter sie nicht kennt: unter
 * Windows bis terminal/75 (Zähler des Job-Objekts) immer, unter Unix, wenn `ps`
 * für diesen Prozess keinen lesbaren Wert lieferte.
 */
export interface PtyProcess {
  readonly pid: number
  /**
   * Der Name: unter Unix die Befehlszeile, unter Windows der Dateiname des
   * Programms (`node.exe`); leer, wenn beides fehlt (etwa ein Zombie).
   */
  readonly command: string
  /**
   * Rechenzeit in Prozent eines Kerns, wie `ps` (`pcpu`) sie nennt; über 100
   * mit mehreren Kernen. Unter Linux das Mittel über die ganze Laufzeit des
   * Prozesses, unter macOS ein gleitendes Mittel der letzten Sekunden.
   */
  readonly cpu?: number
  /** Belegter Arbeitsspeicher (Resident Set, `rss`) in Bytes. */
  readonly memory?: number
}

/**
 * Wie alt die Antwort von `PtyHandle.tree` sein darf (terminal/74): `fresh`
 * (Vorgabe) für Fragen vor dem Schließen oder Beenden, die wissen müssen, was
 * jetzt läuft; `recent` für den Systemmonitor, der eine Antwort bis
 * `TREE_MAX_AGE_MS` alt mit anderen teilt.
 */
export type TreeAge = 'fresh' | 'recent'

/** Was der Adapter für die Prozessinstanz dieses Handles belegen kann. */
export type PtyProcessEnd = 'root-exited' | 'never-started'

export interface PtyHandle {
  pid?(): number | undefined
  /** Einmalige Nachmeldung, falls die Prozessnummer beim Start noch unbekannt ist. */
  onPid?(report: (pid: number) => void): void
  /**
   * true: Der Adapter hat den Prozess angelegt; Eingabe, Größe und `force`
   * erreichen ihn. Scheitert das Programm danach noch (etwa weil es fehlt),
   * kommt das als `exited` mit `beforeOutput`. false: Der Adapter konnte den
   * Start nicht bestätigen. Ob ein Prozess entstand, belegt nur `onExit`.
   * Erfüllt sich immer, spätestens mit dem Ende.
   */
  readonly started: Promise<boolean>
  /** Nach dem Ende ohne Wirkung. */
  write(data: string): void
  /** Wirft nie. */
  resize(cols: number, rows: number): void
  /**
   * Flusskontrolle (terminal/42): `pause` hört auf, Ausgabe zu lesen, bis
   * `resume`; das Programm wartet dann beim Schreiben. Was schon gelesen war,
   * kommt noch. Wirft nie; nach dem Ende ohne Wirkung. `kill` liest vorher
   * weiter, damit das Ende ankommt; danach ist `pause` ohne Wirkung.
   */
  pause(): void
  resume(): void
  /**
   * hangup und terminate bitten den Prozess zu enden, force beendet ihn hart.
   * Der erste Aufruf je Art gilt, jeder weitere ist ohne Wirkung; force wartet
   * auf `started`.
   *
   * Mit manual bleibt die Eskalation beim Nutzer. Erst force beendet den Baum.
   * Sonst gilt die Zusage über den Prozessbaum (terminal/25, ADR 0018): Hat die App ein
   * Terminal beendet, lebt spätestens 1 s nach dem ersten `kill` kein Prozess
   * mehr, den das Beenden trifft (`PtySpawnRequest.tree`), auch wenn das
   * Terminal selbst schon geendet hat; nach `force` sofort. Das harte Ende trifft
   * auch den Prozess des Terminals selbst; die Stufe `force` des Lebenszyklus
   * nach 3 s kommt darum kaum noch an.
   *
   * Unter Unix bei `session` jede Prozessgruppe mit dem Terminal als steuerndem
   * Terminal; bei `descendants` nur die Nachkommen über die Elternkette, die am
   * Terminal hängen, je PID. Ausgenommen ist, wer die Sitzung verlässt
   * (`setsid`), bei `descendants` auch, wer seinen Elternteil verloren hat.
   * Unter Windows gilt für beide Arten das Job-Objekt (`descendants` ist dort
   * dasselbe wie `session`): Ausgenommen ist, wer mit
   * `CREATE_BREAKAWAY_FROM_JOB` startet (`JOB_OBJECT_LIMIT_BREAKAWAY_OK` ist
   * gesetzt), wer nicht von einem Prozess im Job stammt (der Hintergrunddienst
   * von Claude Code startet über WMI, gemessen) und ein Kind aus den ersten
   * Millisekunden, bevor die PID feststeht. Nur mit geladenem Addon; fehlt es,
   * steht das im Protokoll. Dass `claude --bg` unter macOS den Dienst nicht am
   * Terminal lässt, prüft `terminal/57` von Hand.
   * Endet ein Terminal von selbst, bleibt, was es gestartet hat.
   */
  kill(mode: 'hangup' | 'terminate' | 'force', manual?: boolean): void
  /**
   * Der Prozessbaum unter dem Prozess des Terminals, nur auf Anfrage, nie
   * laufend (terminal/49, terminal/74): was das Beenden träfe
   * (`PtySpawnRequest.tree`), ohne den Prozess des Terminals, die Nachkommen
   * flachste zuerst; je Prozess PID, Name, CPU und Speicher (`PtyProcess`).
   *
   * Unter Unix aus einer Abfrage von `ps` für alle Terminals des Ports
   * zusammen (`TreeAge`): Wer fragt, während sie läuft, bekommt dieselbe
   * Antwort; mit `recent` auch bis 1 s nach ihrem Start (`TREE_MAX_AGE_MS` in
   * `process-list.ts`), dann sind die Werte bis 1 s älter als der Aufruf, dazu
   * die Laufzeit von `ps` (höchstens 2 s). Bei `session` auch, wer am Terminal
   * hängt, aber seinen Elternteil verloren hat.
   *
   * Unter Windows aus seinem Job-Objekt (terminal/25), bei jedem Aufruf neu
   * gefragt: PID und Dateiname, ohne CPU und Speicher, bis terminal/75 die
   * Zähler des Job-Objekts bringt; ohne Addon `undefined`.
   *
   * `undefined`: ließ sich nicht feststellen (kein `ps`, keine PID, kein Helfer
   * oder keine Antwort binnen 2 s). Nach dem Ende `[]`. Wirft nie und erfüllt
   * sich binnen 2 s.
   */
  tree(age?: TreeAge): Promise<readonly PtyProcess[] | undefined>
  /**
   * Nur ganze Codepunkte; Stücke dürfen zusammengefasst sein. Ein Zuhörer, der
   * wirft, hält die anderen nicht auf. Der Port bremst nicht: Über rund 25 MB/s
   * für alle Terminals zusammen kommt die Oberfläche nicht nach, und xterm.js
   * verwirft Daten (gemessen in terminal/51; entschieden am 10. Dezember 2026).
   */
  onData(listener: (text: string) => void): Disposable
  /**
   * Genau einmal, nach der letzten Ausgabe. Wer sich nach dem Ende anmeldet,
   * bekommt es nachgeliefert, im nächsten Mikrotask. Ein Zuhörer, der wirft,
   * hält die anderen nicht auf.
   *
   * Die Fakten in `exited` bedeuten auf jedem System dasselbe:
   * `beforeOutput`: Das Programm endete, bevor Ausgabe von ihm ankam; was die
   * Plattform selbst vorschiebt (der Vorspann des ConPTY), zählt nicht.
   * `killed`: Die App hat das Ende mit `kill` verlangt. Beendet der Adapter
   * selbst eine PTY, etwa nach einem Fehler an ihrer Leitung, zählt das nicht.
   */
  /**
   * Der optionale Prozessnachweis gilt genau für dieses Handle. `root-exited`
   * bestätigt nur die Wurzel der PTY; ein überlebender Kindprozess ist möglich.
   */
  onExit(listener: (exit: PtyExit, processEnd?: PtyProcessEnd) => void): Disposable
}

export interface PtyPort {
  /**
   * Startet den Prozess. Wirft nie: Lässt sich die PTY gar nicht anlegen, kommt
   * ein Handle mit `started: false`, dessen Ende `open-failed` ist oder bei
   * gesperrtem Helfer `host-lost` mit `restartBlocked`.
   */
  spawn(request: PtySpawnRequest): PtyHandle
  /** Bereitet vor, was das erste Terminal sonst abwarten müsste. */
  warmUp(): void
  /** Nur mit Helfer: „Neu verbinden“ hebt die Neustartsperre auf und startet den Helfer einmal. */
  reconnect?(): void
  /**
   * Ob das Beenden der App auf das Ende der Terminals warten muss (Frist:
   * `quitWaitMs` in `app/quit-drain.ts`). Bei beiden Adaptern ja: Erst danach
   * beendet `shutdown` die Prozessbäume hart.
   */
  readonly waitsForExitsOnQuit: boolean
  /**
   * Beim Beenden der App, vor dem Trennen der Terminals (`terminalDrain`).
   * macOS und Linux: Ab hier schuldet `shutdown` jedem Terminal, das jetzt lebt,
   * das harte Ende seines Prozessbaums, auch wenn das Terminal vorher endet
   * (terminal/54). Was dazu zählt, legt eine Momentaufnahme hier fest, je nach
   * `PtySpawnRequest.tree` wie bei `kill` (terminal/25, ADR 0018): bei
   * `descendants` nie, wer sich gelöst hat, also nie der Hintergrunddienst von
   * Claude Code. Windows: keine Neustarts mehr; das Job-Objekt des Terminals trägt die
   * Zusage.
   */
  beginQuit(): void
  /**
   * Beim Beenden der App. Jedes Terminal, das dann noch lebt, endet genau
   * einmal, noch während des Aufrufs, mit `host-lost`; danach kommt von ihm
   * nichts mehr. Sein Prozessbaum, jeder, der nach einem `kill` noch auf das
   * harte Ende wartet, und unter macOS und Linux jeder, den `beginQuit`
   * festgelegt hat, endet dabei sofort und hart (Zusage an `kill`, je nach
   * `PtySpawnRequest.tree`). Ein Terminal, das vor `beginQuit` von selbst
   * endete, bleibt unberührt.
   */
  shutdown(): void
}
