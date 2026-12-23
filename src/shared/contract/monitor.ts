/**
 * Vertrag für den Systemmonitor (systemmonitor/01): Die Seite meldet, dass sie
 * sichtbar ist (`watch`), und bekommt dann alle 2 s einen Stand
 * (`onSnapshot`); verdeckt oder geschlossen meldet sie sich ab (`unwatch`).
 * Ohne Abo misst der Hauptprozess nichts (Spec Q28).
 *
 * Die Terminals (systemmonitor/02) stehen in `terminals`; „Zeigen“ (`show`)
 * holt das Fenster eines Terminals nach vorn, auch aus dem Tray, und öffnet
 * dort sein Feld. Keine Anfrage beendet einen Prozess (Spec Q25). Die Zeile
 * „Claude Code“ (systemmonitor/03) steht in `claudeCode`: eine Schätzung, nie
 * je Session, ohne Aktion.
 */
import * as v from 'valibot'
import { extensionSample } from '../diagnostics/extension'
import { observationSchema } from '../diagnostics/observation'
import { terminalIdSchema } from '../brands'
import { APP_PROCESS_KINDS, PROCESS_COMMAND_MAX, type MonitorSnapshot } from '../system-monitor/snapshot'
import { event, message, none, request, nothing, schemaOf } from './define'

// Ohne `v.finite()`: Das Manifest in JSON Schema kennt es nicht; endliche Werte sichert der Adapter.
const amount = v.pipe(v.number(), v.minValue(0))

const pid = v.pipe(v.number(), v.integer(), v.minValue(0))

const terminal = v.object({
  terminalId: terminalIdSchema,
  kind: v.picklist(['attach', 'start', 'direct', 'shell']),
  folder: v.exactOptional(v.object({ name: v.string(), path: v.string() })),
  label: v.exactOptional(v.string()),
  processes: v.exactOptional(
    v.array(
      v.object({
        pid,
        command: v.pipe(v.string(), v.maxLength(PROCESS_COMMAND_MAX)),
        // Fehlt unter Windows bis terminal/75: Die Seite zeigt „nicht verfügbar“.
        cpuPercent: v.exactOptional(amount),
        memoryBytes: v.exactOptional(amount)
      })
    )
  )
})

const claudeCode = v.variant('state', [
  v.object({
    state: v.literal('found'),
    processes: v.pipe(v.number(), v.integer(), v.minValue(1)),
    cpuPercent: amount,
    memoryBytes: amount
  }),
  v.object({ state: v.literal('none') }),
  v.object({ state: v.literal('unavailable') })
])

const snapshot = schemaOf<MonitorSnapshot>()(
  v.object({
    terminals: v.array(terminal),
    instance: v.exactOptional(v.pipe(v.number(), v.integer(), v.minValue(1))),
    extensionSamples: v.exactOptional(v.pipe(v.array(extensionSample), v.maxLength(64))),
    observations: v.exactOptional(v.pipe(v.array(observationSchema), v.maxLength(3))),
    claudeCode,
    memory: v.exactOptional(v.object({ totalBytes: amount, usedBytes: amount })),
    app: v.array(
      v.object({
        pid,
        kind: v.picklist(APP_PROCESS_KINDS),
        cpuPercent: amount,
        memoryBytes: amount,
        label: v.exactOptional(v.string())
      })
    )
  })
)

export const monitor = {
  /** Ab jetzt misst der Hauptprozess für dieses Fenster; der erste Stand kommt sofort. Ändert nichts. */
  watch: request('monitor.watch', { in: none, out: nothing, reads: true }),
  /** Die Seite ist zu oder verdeckt: nicht mehr messen. */
  unwatch: message('monitor.unwatch', { in: none, reads: true }),
  /**
   * „Zeigen“: das Fenster des Terminals nach vorn, auch verborgen im Tray, und
   * dort sein Feld (`terminal.show` für eine Session, `shell.show` für eine
   * Shell). `false`: Das Terminal ist nicht mehr offen. Ändert nichts im Backend.
   */
  show: request('monitor.show', { in: v.object({ terminalId: terminalIdSchema }), out: v.boolean(), reads: true }),
  snapshot: event('monitor.snapshot', snapshot, { role: 'state' })
}
