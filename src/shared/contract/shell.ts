/**
 * Vertrag für den Bereich Shell: „Neues Terminal“, ein Terminal ohne Claude im
 * Fenster (terminal/42, Plan `.scratch/terminal/specs/shell.md`). Die Nummer
 * `shellId` vergibt das Fenster selbst; sie gilt nur in ihm, auch über ein
 * Neuladen. Die Shell endet mit dem Bereich des Fensters (Schließen, Absturz);
 * das Neuladen übersteht sie: Die neue Seite holt sie mit `kept` und öffnet
 * sie binnen 60 s wieder mit `open` (terminal/48).
 */
import { CALL_REFUSALS } from '../cli-calls/types'
import * as v from 'valibot'
import type { ShellKept, ShellOpened } from '../terminal'
import { PROGRAM_COMMAND_MAX, type ShellProgram } from '../terminal/shell-program'
import { cleanShellName, SHELL_NAME_MAX } from '../terminal/shell-name'
import { event, message, none, request, schemaOf } from './define'
import { entry, filledPath, size } from './values'
import { cloudAction } from '../sessions/cloud'
import { instanceId } from '../sessions/provider-target'
import { terminalIdSchema } from '../brands'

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
  /** Dieses Fenster soll die Shell zeigen (Systemmonitor, „Zeigen“, systemmonitor/02). */
  show: event('shell.show', shellId, { role: 'command' }),
  startAgent: request('shell.start-agent', {
    in: v.strictObject({
      instanceId,
      cloud: v.exactOptional(cloudAction),
      prompt: v.pipe(
        v.string(),
        v.maxLength(30000),
        v.check((value) => !value.includes('\0'))
      ),
      folder: v.optional(entry),
      worktree: v.optional(filledPath)
    }),
    out: v.union([
      v.strictObject({ value: v.strictObject({ shellId, folder: v.string(), agent: instanceId }) }),
      v.strictObject({
        reason: v.picklist(['unavailable', 'no-environment', 'no-folder', 'permission-required', ...CALL_REFUSALS])
      })
    ])
  }),
  /**
   * Startet die Shell des Systems im Wurzelordner der Umgebung dieses Fensters,
   * in dieser Größe. Ist sie offen, meldet der Kern ihr Terminal mit
   * `terminal.opened` für `connection`, vor jeder Ausgabe; Ausgabe und Ende
   * kommen dann über `terminal.data` und `terminal.exit` (terminal/77), darum
   * vorher dort anmelden. Läuft die Nummer schon, bleibt es bei der laufenden
   * Shell, mit ihrem Ordner; nach dem Neuladen kommt dann zuerst ihr Puffer als
   * `replay`, bei einer beendeten danach ihr Ende (terminal/48). `folder`: ein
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
          terminalId: terminalIdSchema,
          agent: v.exactOptional(v.string()),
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
  /**
   * Das Fenster braucht die Shell nicht mehr, auch bevor es die Kennung ihres
   * Terminals kennt (terminal/77): Ein ausstehendes Öffnen bricht ab, eine
   * offene endet wie mit `terminal.close`, eine beendete fällt heraus (terminal/43).
   */
  forget: message('shell.forget', { in: v.object({ shellId }), reads: true }),
  /**
   * Läuft in der Shell gerade ein Programm (terminal/49)? Nur auf Anfrage, beim
   * Schließen. Eine Shell, die nicht offen ist, hat keines; was sich nicht
   * feststellen lässt, gilt als laufend.
   */
  program: request('shell.program', { in: v.object({ shellId }), out: program, reads: true })
}
