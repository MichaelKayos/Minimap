/**
 * Port „Prozesswerte“ (systemmonitor/01): CPU und Speicher der Prozesse von
 * Electron für den Systemmonitor, dazu der Arbeitsspeicher des Rechners
 * (systemmonitor/04). Umgesetzt in
 * `adapters/electron/process-metrics.ts` über `app.getAppMetrics()`; der
 * Ersatz für Tests steht in `tests/fakes/process-metrics.ts`.
 *
 * Jeder Aufruf misst: Die CPU gilt seit dem vorigen Aufruf. Darum ruft ihn nur
 * der Monitor, und nur, solange eine Seite ihn zeigt.
 */
import type { AppProcess, SystemMemory } from '../../shared/system-monitor/snapshot'

export interface ProcessMetrics {
  /** Die Prozesse von Electron jetzt; scheitert nie, im schlimmsten Fall leer. */
  appProcesses(): AppProcess[]
  /**
   * Der Arbeitsspeicher des Rechners jetzt, für die Seite und die Stufe der Last (architecture/127); `undefined`, wenn
   * das System ihn nicht nennt.
   */
  systemMemory(): SystemMemory | undefined
}
