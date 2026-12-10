/**
 * Vertrag für den Bereich Shell: „Neues Terminal“, ein Terminal ohne Claude im
 * Fenster (terminal/42, Plan `.scratch/terminal/specs/shell.md`). Die Nummer
 * `shellId` vergibt das Fenster selbst; sie gilt nur in ihm. Die Shell endet mit
 * dem Bereich des Fensters (Schließen, Absturz, Neuladen).
 */
import * as v from 'valibot'
import type { ShellData, ShellExit, ShellOpened } from '../terminal'
import { event, message, nothing, request, schemaOf } from './define'
import { ptyExit } from './terminal'
import { path, size, terminalText } from './values'

/** Die Nummer einer Shell in ihrem Fenster. */
const shellId = v.pipe(v.string(), v.nonEmpty(), v.maxLength(64))

const opened = schemaOf<ShellOpened>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true), shell: v.string(), folder: v.string() }),
    v.object({ ok: v.literal(false), reason: v.picklist(['no-environment', 'no-folder']) })
  ])
)

export const shell = {
  /**
   * Startet die Shell des Systems im Wurzelordner der Umgebung dieses Fensters,
   * in dieser Größe. Die Ausgabe kommt über `data`, darum vorher dort anmelden.
   * Läuft die Nummer schon, bleibt es bei der laufenden Shell. `folder`: ein
   * Ordner relativ zur Umgebung („Terminal hier öffnen“, terminal/46); der
   * Hauptprozess prüft ihn selbst.
   */
  open: request('shell.open', {
    in: v.object({ shellId, size, folder: v.optional(path) }),
    out: opened,
    reads: true
  }),
  write: message('shell.write', { in: v.object({ shellId, data: terminalText }), reads: true }),
  resize: message('shell.resize', { in: v.object({ shellId, size }), reads: true }),
  /** Das Terminal hat so viele Zeichen von `data` verarbeitet (Flusskontrolle, `output-flow.ts`). */
  ack: message('shell.ack', {
    in: v.object({ shellId, chars: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100_000_000)) }),
    reads: true
  }),
  /** „Neues Terminal“ im Menü der App (terminal/46). */
  requested: event('shell.requested', nothing),
  /** Die Ausgabe einer Shell: `onData(shellId, …)`. */
  data: event('shell.data', schemaOf<ShellData>()(v.object({ shellId: v.string(), data: v.string() })), {
    key: 'shellId'
  }),
  /** Die Shell endete von selbst: `onExit(shellId, …)`. */
  exit: event('shell.exit', schemaOf<ShellExit>()(v.object({ shellId: v.string(), exit: ptyExit })), {
    key: 'shellId'
  })
}
