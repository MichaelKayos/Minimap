/** Vertrag für den Bereich Terminal. */
import * as v from 'valibot'
import type {
  AttachSessionResult,
  TerminalData,
  PtyExit,
  TerminalExit,
  TerminalScreen,
  TerminalScreenRequest
} from '../terminal'
import { event, message, none, request, schemaOf } from './define'
import { failure, index, MAX_CELLS, requestId, sessionId, size, terminalText } from './values'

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
export const ptyExit = schemaOf<PtyExit>()(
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

const connection = v.exactOptional(v.pipe(v.string(), v.uuid()))
const terminalExit = schemaOf<TerminalExit>()(
  v.object({ sessionId, connection, exit: ptyExit, stopping: v.exactOptional(v.boolean()) })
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
  show: event('terminal.show', sessionId),
  /**
   * Hängt die App an die Session an. Die Ausgabe kommt über `data`,
   * darum vorher dort anmelden. `attached: false` heißt: Ein anderes Fenster hat sie
   * schon offen. Scheitert es (`busy`, `elsewhere`), steht der Grund im Ergebnis.
   */
  attach: request('terminal.attach', { in: v.object({ sessionId, size, connection }), out: attachResult, reads: true }),
  write: message('terminal.write', { in: v.object({ sessionId, data: terminalText }), reads: true }),
  resize: message('terminal.resize', { in: v.object({ sessionId, size }), reads: true }),
  /**
   * Das Fenster baut seine Verbindung ab, auch wenn sie noch auf das Anhängen wartet.
   * Die Session läuft weiter. `movedTo`: Das Terminal zog zu dieser neuen ID derselben
   * Session (nach `/clear`); deren Anhängen wartet auf dieses Ende (terminal/28).
   */
  detach: message('terminal.detach', { in: v.object({ sessionId, connection, movedTo: v.exactOptional(sessionId) }) }),
  /** Das Ende des Terminals einer Session: `onExit(sessionId, …)`. */
  exit: event('terminal.exit', terminalExit, { key: 'sessionId' }),
  /** Die Antwort auf `readScreen`. */
  sendScreen: message('terminal.send-screen', { in: v.object({ requestId, screen }), reads: true }),
  /** Die Ausgabe eines Terminals, je Session: `onData(sessionId, …)`. */
  data: event('terminal.data', schemaOf<TerminalData>()(v.object({ sessionId, connection, data: v.string() })), {
    key: 'sessionId'
  }),
  /** Der Hauptprozess will wissen, was ein Terminal zeigt. Je Session wie `data`. */
  readScreen: event(
    'terminal.read-screen',
    schemaOf<TerminalScreenRequest>()(v.object({ requestId: v.number(), sessionId, connection })),
    { key: 'sessionId' }
  )
}
