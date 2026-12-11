/**
 * Baustein „Umbenennen“. Läuft die Session im Terminal der App, tippt die App
 * dort `/rename`: So schreibt nur die Session selbst in ihr Transkript. Läuft
 * sie nirgends, schreibt die App den Titel über das Agent SDK. Dazwischen
 * ändert sie nichts.
 *
 * Eine laufende Session überschriebe einen von außen gesetzten Titel wieder,
 * spätestens beim nächsten Start ihres Prozesses.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { RenameSessionResult, Session } from '../../shared/session'
import { renameBlock, sessionByAnyId } from '../../shared/session'
import { cleanSessionName } from '../../shared/session-name'
import { failureOf, type Failure, type FailureKind } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { TerminalScreen } from '../../shared/terminal'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import { holdsCommand, showsEmptyInput, showsEmptyPrompt } from '../../shared/rename/prompt-screen'

/** Das `claude attach` einer Session, genau das, was beim Fragen lief. */
export interface RenameTerminal {
  /** `undefined`: Der Bildschirm ließ sich nicht lesen. */
  screen(): Promise<TerminalScreen | undefined>
  /** `false`: Dieses `attach` läuft nicht mehr. */
  write(data: string): boolean
}

export interface RenameDependencies {
  /** Die Sessions der Umgebung. */
  sessionsOf(environmentPath: AbsolutePath): Promise<Pick<Session, 'id' | 'cwd' | 'replaces'>[]>
  /** Mit einer Abfrage, die erst jetzt beginnt. `undefined`: Sie läuft nicht. */
  listedAfresh(sessionId: SessionId): Promise<ListedNow | undefined>
  /** Die ID, unter der `/bg` die Session weitergeführt hat. */
  continuationOf(sessionId: SessionId): Promise<SessionId | undefined>
  /** Die App setzt die Session gerade fort oder beendet sie. */
  isChanging(sessionId: SessionId): boolean
  /** Das Terminal, wenn die Session in der App offen ist. */
  terminalOf(sessionId: SessionId): RenameTerminal | undefined
  /** `false`: Die Session wird schon umbenannt (`terminal/terminals.ts`, sessions/48). */
  beginRename(sessionId: SessionId): boolean
  endRename(sessionId: SessionId): void
  /** `renameSession` aus dem Agent SDK. */
  writeTitle(sessionId: SessionId, title: string, folder: string): Promise<void>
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

/** Die Meldungen in der Sprache von jetzt. */
const text = (): ReturnType<typeof messages>['failures']['rename'] => messages().failures.rename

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
  sessionId: SessionId,
  name: string
): Promise<Failure | undefined> {
  const listed = await deps.listedAfresh(sessionId)
  if (!listed) return fail('not-running', text().gone)
  // Beim Ort *App* hängt die App an einer Session im Hintergrund.
  const location = listed.location === 'background' ? 'app' : listed.location
  const blocked = renameBlock({ ...listed, location }, messages())
  if (blocked) return blockedBy({ location }, blocked)
  // Nach der Abfrage: So liegt zwischen diesem Blick und dem Tippen nichts.
  const before = await terminal.screen()
  if (!before || !showsEmptyPrompt(before, listed.name)) return fail('not-ready', text().notReady)
  if (deps.isChanging(sessionId)) return busy(text().changing)
  const command = `/rename ${name}`
  if (!terminal.write(command)) return fail('not-running', text().gone)
  // Enter erst, wenn nichts als dieser Befehl in der Eingabe steht.
  const typed = await appears(deps, terminal, (screen) => holdsCommand(screen, command, listed.name))
  if (!typed) return fail('not-ready', text().notSent)
  if (!terminal.write('\r')) return fail('not-running', text().gone)
  // Angekommen ist er erst, wenn die Eingabe wieder leer ist. Welche Session
  // gemeint ist, stand vor Enter fest. Der neue Name im Rahmen kann in xterm
  // verschoben sein, etwa nach Emojis.
  const sent = await appears(deps, terminal, showsEmptyInput)
  if (!sent) return fail('not-ready', text().unconfirmed)
  return undefined
}

/** Läuft die Session, auch unter einer neuen ID? Dann mit ihrem Stand. */
async function runningNow(deps: RenameDependencies, sessionId: SessionId): Promise<ListedNow | undefined> {
  const seen = new Set<SessionId>()
  let current: SessionId | undefined = sessionId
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
  sessionId: SessionId,
  folder: string,
  name: string
): Promise<Failure | undefined> {
  const running = await runningNow(deps, sessionId)
  if (running) return blockedBy(running, renameBlock(running, messages()) ?? text().runsNow)
  // Während der Abfrage kann ein Fortsetzen oder Anhängen begonnen haben.
  if (deps.isChanging(sessionId) || deps.terminalOf(sessionId)) return busy(text().changing)
  await deps.writeTitle(sessionId, name, folder)
  deps.schedulePush()
  return undefined
}

/** In einem Terminal außerhalb der App benennt man sie dort um; sonst später. */
function blockedBy({ location }: { location?: string | undefined }, message: string): Failure {
  return { kind: location === 'terminal' ? 'elsewhere' : 'busy', message }
}

/** Ein erwartbarer Fehler: ein Ergebnis, keine Ausnahme. */
const fail = (kind: FailureKind, message: string): Failure => ({ kind, message })

/** Gerade nicht: Die Session wird geändert oder umbenannt. */
const busy = (message: string): Failure => fail('busy', message)

/**
 * Gibt der Session den Namen. `requestedId` darf eine frühere ID sein: Nach
 * `/bg` kann ein Fenster noch sie nennen. Ein erwartbarer Fehler ist ein
 * normales Ergebnis; nur Unerwartetes (etwa aus dem Agent SDK) fängt `catch`.
 */
export async function renameSession(
  deps: RenameDependencies,
  environmentPath: AbsolutePath,
  requestedId: SessionId,
  rawName: string
): Promise<RenameSessionResult> {
  try {
    const name = cleanSessionName(rawName)
    if (!name) return { ok: false, failure: fail('invalid-input', text().emptyName) }
    const sessions = await deps.sessionsOf(environmentPath)
    const session = sessionByAnyId(sessions, requestedId)
    if (!session) return { ok: false, failure: fail('gone', text().sessionGone) }
    if (!deps.beginRename(session.id)) return { ok: false, failure: busy(text().renaming) }
    let failure: Failure | undefined
    try {
      const terminal = deps.terminalOf(session.id)
      if (!terminal) failure = await renameEnded(deps, session.id, session.cwd, name)
      else if (deps.isChanging(session.id)) failure = busy(text().changing)
      else failure = await typeRename(deps, terminal, session.id, name)
    } finally {
      deps.endRename(session.id)
    }
    return failure ? { ok: false, failure } : { ok: true }
  } catch (error) {
    return { ok: false, failure: failureOf(error) }
  }
}
