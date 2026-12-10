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
import { event, message, none, request, schemaOf } from './define'
import { ptyExit } from './terminal'
import { size, terminalText } from './values'

/** Die Nummer einer Shell in ihrem Fenster. */
const shellId = v.pipe(v.string(), v.nonEmpty(), v.maxLength(64))

const opened = schemaOf<ShellOpened>()(
  v.variant('ok', [
    v.object({ ok: v.literal(true), shell: v.string(), folder: v.string() }),
    v.object({ ok: v.literal(false), reason: v.literal('no-environment') })
  ])
)

export const shell = {
  /**
   * Startet die Shell des Systems im Wurzelordner der Umgebung dieses Fensters,
   * in dieser Größe. Die Ausgabe kommt über `data`, darum vorher dort anmelden.
   * Läuft die Nummer schon, bleibt es bei der laufenden Shell; nach dem
   * Neuladen kommt dann zuerst ihr Puffer über `data`, bei einer beendeten
   * danach ihr Ende über `exit` (terminal/48).
   */
  open: request('shell.open', { in: v.object({ shellId, size }), out: opened, reads: true }),
  /** Die Shells, die das Neuladen dieses Fensters überstanden, in der Reihenfolge ihrer Erstellung. */
  kept: request('shell.kept', {
    in: none,
    out: v.array(
      schemaOf<ShellKept>()(
        v.object({ shellId: v.string(), shell: v.string(), folder: v.string(), ended: v.boolean() })
      )
    ),
    reads: true
  }),
  /** Das Fenster braucht die beendete Shell nicht mehr (etwa nach „Schließen“, terminal/43). */
  forget: message('shell.forget', { in: v.object({ shellId }), reads: true }),
  write: message('shell.write', { in: v.object({ shellId, data: terminalText }), reads: true }),
  resize: message('shell.resize', { in: v.object({ shellId, size }), reads: true }),
  /** Das Terminal hat so viele Zeichen von `data` verarbeitet (Flusskontrolle, `output-flow.ts`). */
  ack: message('shell.ack', {
    in: v.object({ shellId, chars: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100_000_000)) }),
    reads: true
  }),
  /** Die Ausgabe einer Shell: `onData(shellId, …)`. */
  data: event('shell.data', schemaOf<ShellData>()(v.object({ shellId: v.string(), data: v.string() })), {
    key: 'shellId'
  }),
  /** Die Shell endete von selbst: `onExit(shellId, …)`. */
  exit: event('shell.exit', schemaOf<ShellExit>()(v.object({ shellId: v.string(), exit: ptyExit })), {
    key: 'shellId'
  })
}
