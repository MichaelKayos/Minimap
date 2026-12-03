/**
 * Baustein „Umbenennen“. Läuft die Session im Terminal der App, tippt die App
 * dort `/rename`: So schreibt nur die Session selbst in ihr Transkript. Läuft
 * sie nirgends, schreibt die App den Titel über das Agent SDK. Dazwischen
 * ändert sie nichts.
 *
 * Eine laufende Session überschriebe einen von außen gesetzten Titel wieder,
 * spätestens beim nächsten Start ihres Prozesses.
 */
import type { RenameSessionResult, Session } from '../../shared/session'
import { renameBlock, sessionByAnyId } from '../../shared/session'
import { cleanSessionName } from '../../shared/session-name'
import { Failed, failureOf } from '../failed'
import type { TerminalScreen } from '../../shared/terminal'
import type { ListedNow } from '../sessions/activity'
import { holdsCommand, showsEmptyInput, showsEmptyPrompt } from './prompt-screen'

/** Das `claude attach` einer Session, genau das, was beim Fragen lief. */
export interface RenameTerminal {
  /** `undefined`: Der Bildschirm ließ sich nicht lesen. */
  screen(): Promise<TerminalScreen | undefined>
  /** `false`: Dieses `attach` läuft nicht mehr. */
  write(data: string): boolean
}

export interface RenameDependencies {
  /** Die Sessions der Umgebung. */
  sessionsOf(environmentPath: string): Promise<Pick<Session, 'id' | 'cwd' | 'replaces'>[]>
  /** Mit einer Abfrage, die erst jetzt beginnt. `undefined`: Sie läuft nicht. */
  listedAfresh(sessionId: string): Promise<ListedNow | undefined>
  /** Die ID, unter der `/bg` die Session weitergeführt hat. */
  continuationOf(sessionId: string): Promise<string | undefined>
  /** Die App setzt die Session gerade fort oder beendet sie. */
  isChanging(sessionId: string): boolean
  /** Das Terminal, wenn die Session in der App offen ist. */
  terminalOf(sessionId: string): RenameTerminal | undefined
  /** `renameSession` aus dem Agent SDK. */
  writeTitle(sessionId: string, title: string, folder: string): Promise<void>
  schedulePush(): void
  pause(milliseconds: number): Promise<void>
}

/** So oft sieht die App nach, bis der Bildschirm passt. */
const LOOKS = 20
/**
 * Dazwischen. Auch vor dem ersten Blick: Kommt Enter mit dem Text an, hält
 * claude beides für Eingefügtes und macht nur eine neue Zeile.
 */
const LOOK_EVERY_MS = 150

const GONE = 'Die Session läuft nicht mehr in diesem Terminal. Noch einmal versuchen.'
const CHANGING = 'Die Session wird gerade fortgesetzt oder beendet. Noch einmal versuchen.'
const NOT_READY =
  'Die Eingabe der Session ist nicht leer, oder das Terminal zeigt gerade etwas anderes. ' +
  'Im Vollbild die Eingabe leeren oder zur Session zurückkehren, dann noch einmal umbenennen. ' +
  'Ist beides schon so, etwa nach Emojis im Namen: die Fenstergröße ändern, damit claude neu zeichnet.'
const NOT_SENT =
  'Der Befehl wurde nicht abgeschickt, weil er nicht wie getippt in der Eingabe steht. ' +
  'Bitte im Vollbild die Eingabe prüfen und leeren.'
const UNCONFIRMED =
  'Ob der Befehl angekommen ist, ließ sich nicht sehen. Bitte im Vollbild prüfen.'

/** Sieht nach, bis `matches` passt. `false`: Es passte nie. */
async function appears(
  deps: RenameDependencies,
  terminal: RenameTerminal,
  matches: (screen: TerminalScreen) => boolean
): Promise<boolean> {
  for (let look = 0; look < LOOKS; look += 1) {
    await deps.pause(LOOK_EVERY_MS)
    const screen = await terminal.screen()
    if (screen && matches(screen)) return true
  }
  return false
}

async function typeRename(
  deps: RenameDependencies,
  terminal: RenameTerminal,
  sessionId: string,
  name: string
): Promise<void> {
  const listed = await deps.listedAfresh(sessionId)
  if (!listed) throw new Failed('not-running', GONE)
  // Beim Ort *App* hängt die App an einer Session im Hintergrund.
  const location = listed.location === 'background' ? 'app' : listed.location
  const blocked = renameBlock({ ...listed, location })
  if (blocked) throw blockedBy({ location }, blocked)
  // Nach der Abfrage: So liegt zwischen diesem Blick und dem Tippen nichts.
  const before = await terminal.screen()
  if (!before || !showsEmptyPrompt(before, listed.name)) throw new Failed('not-ready', NOT_READY)
  if (deps.isChanging(sessionId)) throw new Failed('busy', CHANGING)
  const command = `/rename ${name}`
  if (!terminal.write(command)) throw new Failed('not-running', GONE)
  // Enter erst, wenn nichts als dieser Befehl in der Eingabe steht.
  const typed = await appears(deps, terminal, (screen) =>
    holdsCommand(screen, command, listed.name)
  )
  if (!typed) throw new Failed('not-ready', NOT_SENT)
  if (!terminal.write('\r')) throw new Failed('not-running', GONE)
  // Angekommen ist er erst, wenn die Eingabe wieder leer ist. Welche Session
  // gemeint ist, stand vor Enter fest. Der neue Name im Rahmen kann in xterm
  // verschoben sein, etwa nach Emojis.
  const sent = await appears(deps, terminal, showsEmptyInput)
  if (!sent) throw new Failed('not-ready', UNCONFIRMED)
}

/** Läuft die Session, auch unter einer neuen ID? Dann mit ihrem Stand. */
async function runningNow(
  deps: RenameDependencies,
  sessionId: string
): Promise<ListedNow | undefined> {
  const seen = new Set<string>()
  let current: string | undefined = sessionId
  while (current && !seen.has(current)) {
    seen.add(current)
    const listed = await deps.listedAfresh(current)
    if (listed) return listed
    current = await deps.continuationOf(current)
  }
  return undefined
}

async function renameEnded(
  deps: RenameDependencies,
  sessionId: string,
  folder: string,
  name: string
): Promise<void> {
  const running = await runningNow(deps, sessionId)
  if (running) {
    throw blockedBy(running, renameBlock(running) ?? 'Die Session läuft inzwischen.')
  }
  // Während der Abfrage kann ein Fortsetzen oder Anhängen begonnen haben.
  if (deps.isChanging(sessionId) || deps.terminalOf(sessionId)) throw new Failed('busy', CHANGING)
  await deps.writeTitle(sessionId, name, folder)
  deps.schedulePush()
}

/** In einem Terminal außerhalb der App benennt man sie dort um; sonst später. */
function blockedBy({ location }: { location?: string | undefined }, message: string): Failed {
  return new Failed(location === 'terminal' ? 'elsewhere' : 'busy', message)
}

/** Sessions, die gerade umbenannt werden. */
const renaming = new Set<string>()

/**
 * Gibt der Session den Namen. `requestedId` darf eine frühere ID sein: Nach
 * `/bg` kann ein Fenster noch sie nennen. Ein Fehler ist ein normales Ergebnis.
 */
export async function renameSession(
  deps: RenameDependencies,
  environmentPath: string,
  requestedId: string,
  rawName: string
): Promise<RenameSessionResult> {
  try {
    const name = cleanSessionName(rawName)
    if (!name) throw new Failed('invalid-input', 'Der Name darf nicht leer sein.')
    const sessions = await deps.sessionsOf(environmentPath)
    const session = sessionByAnyId(sessions, requestedId)
    if (!session) throw new Failed('gone', 'Die Session gibt es in dieser Umgebung nicht mehr.')
    if (renaming.has(session.id)) throw new Failed('busy', 'Die Session wird gerade umbenannt.')
    renaming.add(session.id)
    try {
      const terminal = deps.terminalOf(session.id)
      if (!terminal) await renameEnded(deps, session.id, session.cwd, name)
      else if (deps.isChanging(session.id)) throw new Failed('busy', CHANGING)
      else await typeRename(deps, terminal, session.id, name)
    } finally {
      renaming.delete(session.id)
    }
    return { ok: true }
  } catch (error) {
    return { ok: false, failure: failureOf(error) }
  }
}
