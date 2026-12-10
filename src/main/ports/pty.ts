/**
 * Naht „PTY“: ein Prozess in einem Pseudoterminal, ohne node-pty und ohne
 * Electron. Umgesetzt in `adapters/node-pty/` (Unix im Hauptprozess, Windows
 * über den Helfer in `adapters/node-pty/win32/`). Signatur aus dem Review,
 * Abschnitt C (`docs/review/tauri-readiness.md`).
 */
import type { PtyExit } from '../../shared/terminal'
import type { Disposable } from './disposable'

/** Steht in `shared`, weil der Text dazu (`terminalNotice`) dort entsteht. */
export type { PtyExit }

export interface PtySpawnRequest {
  file: string
  args: readonly string[]
  cwd: string
  env: Record<string, string>
  cols: number
  rows: number
}

export interface PtyHandle {
  /**
   * true: Der Adapter hat den Prozess angelegt; Eingabe, Größe und `force`
   * erreichen ihn. Scheitert das Programm danach noch (etwa weil es fehlt),
   * kommt das als `exited` mit `beforeOutput`. false: Es gab nie einen Prozess;
   * das Ende ist dann `open-failed`, `start-timeout` oder `host-lost`.
   * Erfüllt sich immer, spätestens mit dem Ende.
   */
  readonly started: Promise<boolean>
  /** Nach dem Ende ohne Wirkung. */
  write(data: string): void
  /** Wirft nie. */
  resize(cols: number, rows: number): void
  /**
   * hangup und terminate bitten den Prozess zu enden, force beendet ihn hart.
   * macOS und Linux: Nach force lebt kein Prozess aus dem Terminal mehr, auch
   * kein Kind und kein Hintergrund-Job, auch keiner, der SIGHUP ignoriert
   * (terminal/54, Fall `tree` der Konformität): SIGKILL an den Prozess, SIGHUP
   * an die Gruppen seiner Sitzung (node-pty startet jedes Terminal mit
   * `setsid`), nach 1 s SIGKILL an jeden Prozess der Sitzung und jeden
   * Nachfahren; das Ende des Terminals kann vor diesem letzten Schritt kommen.
   * Grenze beim Beenden der App: force kommt 3 s nach hangup, und so lange
   * wartet das Beenden unter Unix höchstens (`quitWaitMs`). Beide Fristen laufen
   * ab dem Trennen; das SIGKILL 1 s nach force, womöglich auch schon die
   * Prozessliste davor, erreicht dann die endende App nicht mehr. Ein Prozess,
   * der SIGHUP ignoriert, kann das Beenden der App darum überleben.
   * Windows: noch keine Zusage; force trifft nur den Prozess, ein Kind kann
   * überleben (offen bis terminal/55, Job-Objekt im PTY-Helfer).
   * Der erste Aufruf je Art gilt, jeder weitere ist ohne Wirkung; force wartet
   * auf `started`.
   */
  kill(mode: 'hangup' | 'terminate' | 'force'): void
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
  onExit(listener: (exit: PtyExit) => void): Disposable
}

export interface PtyPort {
  /**
   * Startet den Prozess. Wirft nie: Lässt sich die PTY gar nicht anlegen, kommt
   * ein Handle mit `started: false`, dessen Ende `open-failed` ist.
   */
  spawn(request: PtySpawnRequest): PtyHandle
  /** Bereitet vor, was das erste Terminal sonst abwarten müsste. */
  warmUp(): void
  /** Ob das Beenden der App auf das Ende der Terminals warten muss (Frist: `quitWaitMs` in `app/quit-drain.ts`). */
  readonly waitsForExitsOnQuit: boolean
  /**
   * Beim Beenden der App. Jedes Terminal, das dann noch lebt, endet genau
   * einmal, noch während des Aufrufs, mit `host-lost`; danach kommt von ihm
   * nichts mehr. Unter Unix bekommt es dabei nur SIGHUP, kein force: Die
   * Zusage von `PtyHandle.kill` über die ganze Sitzung gilt hier nicht (siehe dort).
   */
  shutdown(): void
}
