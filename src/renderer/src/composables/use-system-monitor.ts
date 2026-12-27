/**
 * Das Abo der Seite „Systemmonitor“ (systemmonitor/01, Spec Q28): Solange die
 * Seite steht und sichtbar ist, misst der Hauptprozess alle 2 s und schickt den
 * Stand. Sonst meldet sie sich ab, und es wird nichts gemessen. Ob das Fenster
 * verborgen (Tray) oder minimiert ist, prüft der Hauptprozess selbst: Ohne
 * Bremse im Hintergrund (app-rahmen/79) bleibt `visibilityState` dann `visible`. Der Verlauf der letzten 60 s bleibt im
 * Speicher dieser Seite; geschlossen ist er weg.
 */
import { onBeforeUnmount, onMounted, shallowRef, watch, type ShallowRef } from 'vue'
import { monitorProcesses, type MonitorSnapshot } from '../../../shared/system-monitor/snapshot'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { claudeCodeSample } from '../system-monitor/claude-code-row'
import { appendHistory, type MonitorHistory } from '../system-monitor/monitor-rows'
import { appendTrace, type TraceHistory } from '../system-monitor/trace-history'
import { useDomEvent } from './use-dom-event'

interface SystemMonitorFeed {
  traces: ShallowRef<TraceHistory>
  /** Der letzte Stand; `undefined` bis zur ersten Messung. */
  snapshot: ShallowRef<MonitorSnapshot | undefined>
  history: ShallowRef<MonitorHistory>
}

/** `hidden`: Die Seite steht, ist aber verdeckt (unter einem Vollbild). */
export function useSystemMonitor(hidden: () => boolean): SystemMonitorFeed {
  const snapshot = shallowRef<MonitorSnapshot>()
  const history = shallowRef<MonitorHistory>(new Map())
  const traces = shallowRef<TraceHistory>({ ticks: [], dropped: 0 })
  let watching = false
  let mounted = false

  const stop = api.monitor.onSnapshot((next) => {
    if (!watching) return
    const now = Date.now()
    traces.value = appendTrace(traces.value, next.observations, now, next.instance)
    snapshot.value = next
    // Dazu die Zeile „Claude Code“ (systemmonitor/03) unter einem eigenen Schlüssel.
    history.value = appendHistory(history.value, [...monitorProcesses(next), ...claudeCodeSample(next)], now)
  })

  /** Abo, wenn die Seite zu sehen ist; sonst abmelden. */
  function sync(): void {
    const visible = mounted && !hidden() && document.visibilityState === 'visible'
    if (visible === watching) return
    watching = visible
    if (visible) void api.monitor.watch().catch((error: unknown) => reportError('Systemmonitor abonnieren', error))
    else api.monitor.unwatch()
  }

  onMounted(() => {
    mounted = true
    sync()
  })
  watch(hidden, sync)
  useDomEvent('document', 'visibilitychange', sync)
  onBeforeUnmount(() => {
    mounted = false
    sync()
    stop()
  })
  return { snapshot, history, traces }
}
