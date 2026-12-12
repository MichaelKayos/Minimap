/**
 * Vertrag für den Bereich Shell: „Neues Terminal“, ein Terminal ohne Claude im
 * Fenster (terminal/42, Plan `.scratch/terminal/specs/shell.md`). Die Nummer
 * `shellId` vergibt das Fenster selbst; sie gilt nur in ihm, auch über ein
 * Neuladen. Die Shell endet mit dem Bereich des Fensters (Schließen, Absturz);
 * das Neuladen übersteht sie: Die neue Seite holt sie mit `kept` und öffnet
 * sie binnen 60 s wieder mit `open` (terminal/48).
 */
import * as v from 'valibot'
import type { ShellData, ShellExit, ShellKept, ShellOpened } from '../terminal'
import { PROGRAM_COMMAND_MAX, type ShellProgram } from '../terminal/shell-program'
import { cleanShellName, SHELL_NAME_MAX } from '../terminal/shell-name'
import { event, message, none, request, schemaOf } from './define'
import { ptyExit } from './terminal'
import { entry, filledPath, size, terminalText } from './values'

/** Die Nummer einer Shell in ihrem Fenster. */
const shellId = v.pipe(v.string(), v.nonEmpty(), v.maxLength(64))
const connection = v.exactOptional(v.pipe(v.string(), v.uuid()))

const opened = schemaOf<ShellOpened>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true), shell: v.string(), folder: v.string() }),
    v.object({ ok: v.literal(false), reason: v.picklist(['no-environment', 'no-folder', 'cancelled']) })
  ])
)

const program = schemaOf<ShellProgram>()(
  v.variant('running', [
    v.object({ running: v.literal(false) }),
    v.object({
      running: v.literal(true),
      command: v.exactOptional(v.pipe(v.string(), v.maxLength(PROGRAM_COMMAND_MAX)))
    })
  ])
)

export const shell = {
  /**
   * Startet die Shell des Systems im Wurzelordner der Umgebung dieses Fensters,
   * in dieser Größe. Die Ausgabe kommt über `data`, darum vorher dort anmelden.
   * Läuft die Nummer schon, bleibt es bei der laufenden Shell, mit ihrem
   * Ordner; nach dem Neuladen kommt dann zuerst ihr Puffer als `replay` über `data`, bei
   * einer beendeten danach ihr Ende über `exit` (terminal/48). `folder`: ein
   * Ordner relativ zur Umgebung („Terminal hier öffnen“, terminal/46); der
   * Hauptprozess prüft ihn selbst, nur für eine neue Shell. `worktree`: der
   * absolute Ordner eines Worktrees der Umgebung („Im Terminal öffnen“,
   * worktree-management/22); der Hauptprozess startet nur in einem, den Git
   * für die Umgebung nennt, sonst `no-folder`. Mit ihm gilt `folder` nicht.
   * Mit `retained` wird nur eine noch vorhandene Shell wieder verbunden. Fehlt
   * sie, kommt `cancelled`.
   */
  open: request('shell.open', {
    in: v.object({
      shellId,
      size,
      folder: v.optional(entry),
      worktree: v.optional(filledPath),
      connection,
      retained: v.exactOptional(v.literal(true))
    }),
    out: opened,
    reads: true
  }),
  /** Die Shells, die das Neuladen dieses Fensters überstanden, in der Reihenfolge ihrer Erstellung. */
  kept: request('shell.kept', {
    in: none,
    out: v.array(
      schemaOf<ShellKept>()(
        v.object({
          shellId: v.string(),
          shell: v.string(),
          folder: v.string(),
          ended: v.boolean(),
          number: v.exactOptional(v.number()),
          title: v.exactOptional(v.string()),
          name: v.exactOptional(v.string())
        })
      )
    ),
    reads: true
  }),
  /**
   * Die Nummer gleicher Titel, die das Fenster der Shell gab (Entscheidung 19,
   * terminal/47): Der Hauptprozess merkt sie sich und gibt sie nach dem
   * Neuladen mit `kept` zurück, damit „Terminal · src (2)“ bleibt.
   */
  numbered: message('shell.numbered', {
    in: v.object({ shellId, number: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(10_000)) }),
    reads: true
  }),
  /** Behält den Namen beim Neuladen des Fensters. */
  rename: message('shell.rename', {
    in: v.object({
      shellId,
      name: v.pipe(
        v.string(),
        v.nonEmpty(),
        v.maxLength(SHELL_NAME_MAX),
        v.check((name) => name === cleanShellName(name))
      )
    })
  }),
  /** Das Fenster braucht die beendete Shell nicht mehr (etwa nach „Schließen“, terminal/43). */
  forget: message('shell.forget', { in: v.object({ shellId }), reads: true }),
  /**
   * Das Fenster schließt die Shell (terminal/43): Eine offene endet mit allem,
   * was in ihr läuft, ohne `exit` zu melden; eine beendete vergisst es wie mit `forget`.
   */
  close: message('shell.close', { in: v.object({ shellId }), reads: true }),
  write: message('shell.write', { in: v.object({ shellId, connection, data: terminalText }), reads: true }),
  resize: message('shell.resize', { in: v.object({ shellId, connection, size }), reads: true }),
  /** Das Terminal hat so viele Zeichen von `data` verarbeitet (Flusskontrolle, `output-flow.ts`). */
  ack: message('shell.ack', {
    in: v.object({
      shellId,
      connection,
      chars: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100_000_000))
    }),
    reads: true
  }),
  /**
   * Läuft in der Shell gerade ein Programm (terminal/49)? Nur auf Anfrage, beim
   * Schließen. Eine Shell, die nicht offen ist, hat keines; was sich nicht
   * feststellen lässt, gilt als laufend.
   */
  program: request('shell.program', { in: v.object({ shellId }), out: program, reads: true }),
  /** Vor Live-Ausgabe beim Wiederverbinden ein Puffer, auch wenn er leer ist. */
  data: event(
    'shell.data',
    schemaOf<ShellData>()(
      v.object({ shellId: v.string(), connection, phase: v.picklist(['replay', 'live']), data: v.string() })
    ),
    { key: 'shellId' }
  ),
  /** Die Shell endete von selbst: `onExit(shellId, …)`. */
  exit: event('shell.exit', schemaOf<ShellExit>()(v.object({ shellId: v.string(), connection, exit: ptyExit })), {
    key: 'shellId'
  })
}
