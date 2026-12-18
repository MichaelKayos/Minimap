/**
 * Port „Prozesswerte“ (systemmonitor/01): CPU und Speicher der Prozesse von
 * Electron für den Systemmonitor. Umgesetzt in
 * `adapters/electron/process-metrics.ts` über `app.getAppMetrics()`; der
 * Ersatz für Tests steht in `tests/fakes/process-metrics.ts`.
 *
 * Jeder Aufruf misst: Die CPU gilt seit dem vorigen Aufruf. Darum ruft ihn nur
 * der Monitor, und nur, solange eine Seite ihn zeigt.
 */
import type { AppProcess } from '../../shared/system-monitor/snapshot'

export interface ProcessMetrics {
  /** Die Prozesse von Electron jetzt; scheitert nie, im schlimmsten Fall leer. */
  appProcesses(): AppProcess[]
}
