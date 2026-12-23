/**
 * Vertrag für den Bereich Terminal: ein Vertrag für alle Arten (terminal/77,
 * ADR 0026 Q37). `write`, `resize`, `ack`, `close`, `data` und `exit` gelten
 * jedem Terminal unter seiner `TerminalId`, die der Kern mit `opened` nennt.
 * Was nur Sessions brauchen (`attach`, `detach`, `showElsewhere`, `readScreen` …),
 * steht hier als eigener Eintrag; was nur Shells brauchen, in `shell.ts`.
 */
import * as v from 'valibot'
import { terminalIdSchema } from '../brands'
import type {
  AttachSessionResult,
  TerminalData,
  TerminalKind,
  TerminalOpened,
  PtyExit,
  TerminalExit,
  TerminalScreen,
  TerminalScreenRequest
} from '../terminal'
import { event, message, none, request, schemaOf } from './define'
import { backgroundSessionId, failure, index, MAX_CELLS, requestId, sessionId, size, terminalText } from './values'

/** Eine Zeile des Bildschirms: höchstens so viele Zeichen, wie Zellen darin Platz haben, mit Luft für breite Zeichen. */
const screenText = v.pipe(v.string(), v.maxLength(MAX_CELLS * 4))
const screen = schemaOf<TerminalScreen>()(
  v.object({
    rows: v.pipe(v.array(v.object({ text: screenText, solid: screenText })), v.maxLength(MAX_CELLS)),
    cursorRow: index,
    cursorColumn: index
  })
)

/** Wie ein Prozess in einem Pseudoterminal endete (`PtyExit`); auch für das Terminal eines Starts. */
const ptyExit = schemaOf<PtyExit>()(
  v.variant('kind', [
    v.object({
      kind: v.literal('exited'),
      code: v.number(),
      signal: v.exactOptional(v.number()),
      beforeOutput: v.boolean(),
      killed: v.boolean()
    }),
    v.object({ kind: v.literal('open-failed'), error: v.string() }),
    v.object({ kind: v.literal('start-timeout') }),
    v.object({ kind: v.literal('host-lost'), restartBlocked: v.exactOptional(v.literal(true)) })
  ])
)

const attachResult = schemaOf<AttachSessionResult>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true), attached: v.boolean() }),
    v.object({ ok: v.literal(false), failure })
  ])
)

/** Die Verbindung eines Terminals im Fenster: Das Fenster wählt sie bei jedem Öffnen neu. */
export const terminalConnection = v.pipe(v.string(), v.uuid())
const connection = v.exactOptional(terminalConnection)
const terminalId = terminalIdSchema
const kind = schemaOf<TerminalKind>()(v.picklist(['attach', 'start', 'direct', 'shell']))
const terminalExit = schemaOf<TerminalExit>()(
  v.object({
    terminalId,
    kind,
    connection,
    exit: ptyExit,
    sessionId: v.exactOptional(sessionId),
    stopping: v.exactOptional(v.boolean())
  })
)

export const terminal = {
  /** Vor dem erneuten Öffnen durch den Nutzer. Der Helfer startet nur bei aktiver Neustartsperre. */
  reconnect: message('terminal.reconnect', { in: none }),
  /** Prüft das andere Fenster, ohne es schon nach vorn zu holen. */
  showElsewhere: request('terminal.show-elsewhere', {
    in: v.union([sessionId, v.object({ sessionId, includeResuming: v.literal(true) })]),
    out: v.union([v.literal(false), v.object({ permit: requestId })])
  }),
  /** Erst der weiterhin gewünschte Aufruf zeigt das andere Fenster. Die Freigabe gilt einmal. */
  focusElsewhere: request('terminal.focus-elsewhere', { in: requestId, out: v.boolean() }),
  /** Dieses Fenster soll die offene Session zeigen. */
  show: event('terminal.show', sessionId, { role: 'command' }),
  /**
   * Hängt die App an die Session an. Die Ausgabe kommt über `data`,
   * darum vorher dort anmelden. `attached: false` heißt: Ein anderes Fenster hat sie
   * schon offen. Scheitert es (`busy`, `elsewhere`), steht der Grund im Ergebnis.
   */
  attach: request('terminal.attach', {
    in: v.object({ sessionId: backgroundSessionId, size, connection }),
    out: attachResult,
    reads: true
  }),
  /**
   * Der Kern hat für diese Verbindung ein Terminal geöffnet oder wieder
   * verbunden, mit Kennung und Art; vor jeder Ausgabe der Verbindung. Darum
   * meldet sich das Fenster hier je Verbindung an, bevor es öffnet
   * (`attach`, `shell.open`, `newSession.start`).
   */
  opened: event(
    'terminal.opened',
    schemaOf<TerminalOpened>()(v.object({ connection: terminalConnection, terminalId, kind })),
    { key: 'connection', role: 'command' }
  ),
  /** Eingabe in ein Terminal; ein fremdes Fenster schreibt nichts (der eine Weg hinein, terminal/76). */
  write: message('terminal.write', { in: v.object({ terminalId, connection, data: terminalText }), reads: true }),
  resize: message('terminal.resize', { in: v.object({ terminalId, connection, size }), reads: true }),
  /** Das Terminal hat so viele Zeichen von `data` verarbeitet (Flusskontrolle, `output-flow.ts`; jede Art, terminal/78). */
  ack: message('terminal.ack', {
    in: v.object({
      terminalId,
      connection,
      chars: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100_000_000))
    }),
    reads: true
  }),
  /**
   * Das Fenster schließt das Terminal: Eine Shell endet mit allem, was in ihr
   * läuft, ohne `exit` (terminal/43), ein Start bricht ab, und bei einer
   * Session endet ihr `claude attach` wie mit `detach`; die Session läuft weiter.
   */
  close: message('terminal.close', { in: v.object({ terminalId, connection }), reads: true }),
  /**
   * Das Fenster baut seine Verbindung ab, auch wenn sie noch auf das Anhängen wartet.
   * Die Session läuft weiter. `movedTo`: Das Terminal zog zu dieser neuen ID derselben
   * Session (nach `/clear`); deren Anhängen wartet auf dieses Ende (terminal/28).
   */
  detach: message('terminal.detach', { in: v.object({ sessionId, connection, movedTo: v.exactOptional(sessionId) }) }),
  /** Das Ende eines Terminals: `onExit(terminalId, …)`, ohne Schlüssel jedes Ende. */
  exit: event('terminal.exit', terminalExit, { key: 'terminalId', role: 'stream' }),
  /** Die Antwort auf `readScreen`. */
  sendScreen: message('terminal.send-screen', { in: v.object({ requestId, screen }), reads: true }),
  /** Die Ausgabe eines Terminals: `onData(terminalId, …)`. */
  data: event(
    'terminal.data',
    schemaOf<TerminalData>()(
      v.object({ terminalId, connection, phase: v.picklist(['replay', 'live']), data: v.string() })
    ),
    { key: 'terminalId', role: 'stream' }
  ),
  /** Der Hauptprozess will wissen, was ein Terminal zeigt. Je Session wie `data`. */
  readScreen: event(
    'terminal.read-screen',
    schemaOf<TerminalScreenRequest>()(v.object({ requestId: v.number(), sessionId, connection })),
    { key: 'sessionId', role: 'command' }
  )
}
